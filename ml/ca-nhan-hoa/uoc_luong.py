from __future__ import annotations

import numpy as np

from dac_trung import TEN, co_lam_dung, dac_trung, nhan
from do_thi import MOC, DoThi
from nguoi_hoc_gia import MUC_TIEU, QuanThe, sig

DAU = {t: 1 for t in ("khai_co", "khai_khac", "tu_ma_dung", "tu_tl_dung", "sau_ma_dung", "sau_tl_dung", "hoc_dung", "mang_dung", "ngoai_dung")}
DAU |= {t: -1 for t in ("khai_khong_trong", "khai_khong_tren", "khai_khong_viec_nao", "tu_ma_sai", "tu_tl_sai", "truoc_ma_sai", "truoc_tl_sai", "mang_sai", "ngoai_sai")}


def so_bai_duong(q: QuanThe, dt: DoThi) -> np.ndarray:
    return np.stack([np.bincount(dt.cum, dt.duong(m), dt.U) for m in MUC_TIEU])[q.khai.muc_tieu]


def logistic(X, y, w, l2=1.0, dau=None, goc=None, vong=60):
    X = X.astype(np.float64)
    F = X.shape[1]
    goc = np.zeros(F) if goc is None else goc
    mo = np.ones(F, bool)
    b = goc.copy()
    dau = np.zeros(F) if dau is None else dau
    while True:
        i = np.where(mo)[0]
        Z = X[:, i]
        for _ in range(vong):
            p = sig(X @ b)
            g = Z.T @ (w * (y - p)) - l2 * (b[i] - goc[i])
            H = (Z * (w * p * (1 - p))[:, None]).T @ Z + l2 * np.eye(len(i))
            d = np.linalg.solve(H, g)
            b[i] += np.clip(d, -2, 2)
            if np.abs(d).max() < 1e-8:
                break
        xau = mo & (dau * b < 0)
        if not xau.any():
            return b
        mo[xau] = False
        b[xau] = 0


class CachDoan:
    def bo_qua(self, q, gia=3.0):
        return self.doan(q) > gia / (gia + 1)


class TiLeChung(CachDoan):
    ten = "Đoán theo tỉ lệ chung"

    def __init__(self, dt: DoThi):
        self.dt = dt

    def khop(self, q):
        y, so = nhan(q, self.dt)
        self.p = np.array([(y * so)[:, self.dt.mang == m].sum() / so[:, self.dt.mang == m].sum() for m in range(6)])
        return self

    def doan(self, q):
        return np.broadcast_to(self.p[self.dt.mang], (q.n, self.dt.U)).copy()


class LuatTay(CachDoan):
    ten = "Luật tin lời khai"
    MUC = np.array([0.35, 0.90, 0.90, 0.10, 0.70, 0.10, 0.10])

    def __init__(self, dt: DoThi):
        self.dt = dt
        self.G = np.zeros((dt.L, dt.U), np.float32)
        self.G[np.arange(dt.L), dt.cum] = 1

    def truong_hop(self, q: QuanThe) -> np.ndarray:
        dt, G = self.dt, self.G
        dung, sai = q.ma_dung + q.tl_dung + q.hoc_dung, q.ma_sai + q.tl_sai + q.hoc_sai
        d0, s0 = dung @ G, sai @ G
        d1, s1 = dung @ (dt.sau >= 0.5), sai @ (dt.truoc >= 0.5)
        moc = [dt.so(m) for m in MOC.values()]
        khai = (q.khai.moc.astype(np.float32) @ (np.maximum(dt.sau[moc], G[moc]) >= 0.5)) > 0
        ra = np.where(q.khai.da_hoi[:, None], 5, 6) * np.ones((1, dt.U), int)
        ra = np.where(khai, 4, ra)
        ra = np.where((s1 > 0) & (s1 >= d1), 3, ra)
        ra = np.where((d1 > 0) & (d1 > s1), 2, ra)
        ra = np.where((d0 > 0) & (d0 > s0), 1, ra)
        return np.where((s0 > 0) & (s0 >= d0), 0, ra)

    def khop(self, q):
        return self

    def doan(self, q):
        return self.MUC[self.truong_hop(q)]

    def bo_qua(self, q, gia=3.0):
        return np.isin(self.truong_hop(q), (1, 2, 4))


class LuatChinhMuc(LuatTay):
    ten = "Luật chỉnh mức"

    def khop(self, q):
        th = self.truong_hop(q)
        y, so = nhan(q, self.dt)
        mang = np.broadcast_to(self.dt.mang, th.shape)
        khoa = th * 6 + mang
        tu = np.bincount(khoa.ravel(), (y * so).ravel(), 42)
        mau = np.bincount(khoa.ravel(), so.ravel(), 42)
        chung = tu.reshape(7, 6).sum(1) / np.maximum(mau.reshape(7, 6).sum(1), 1)
        self.p = ((tu.reshape(7, 6) + 50 * chung[:, None]) / (mau.reshape(7, 6) + 50))
        return self

    def doan(self, q):
        return self.p[self.truong_hop(q), self.dt.mang[None]]

    bo_qua = CachDoan.bo_qua


class LuatCoKiem(LuatChinhMuc):
    ten = "Luật có kiểm"

    def bo_qua(self, q, gia=3.0):
        return np.isin(self.truong_hop(q), (1, 2))


class HoiQuy(CachDoan):
    ten = "Hồi quy logistic"

    def __init__(self, dt: DoThi, bo: tuple[str, ...] = (), ten: str | None = None):
        self.dt, self.ten = dt, ten or self.ten
        self.giu = np.array([t not in bo for t in TEN])
        self.dau = np.array([DAU.get(t, 0) for t in TEN], float)
        self.b = np.zeros(len(TEN))

    def khop(self, q, l2=1.0):
        X = dac_trung(q, self.dt).reshape(-1, len(TEN))
        y, so = nhan(q, self.dt)
        w = (so / np.maximum(so.sum(1, keepdims=True), 1)).ravel()
        co = w > 0
        b = np.zeros(len(TEN))
        b[self.giu] = logistic(X[co][:, self.giu], y.ravel()[co], w[co], l2, self.dau[self.giu])
        self.b = b
        return self

    def doan(self, q):
        return sig(dac_trung(q, self.dt) @ self.b)

    def bo_qua(self, q, gia=3.0):
        return (self.doan(q) > gia / (gia + 1)) & co_lam_dung(q, self.dt)
