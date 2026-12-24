from __future__ import annotations

import numpy as np

from dac_trung import co_lam_dung
from do_thi import MOC, DoThi
from nguoi_hoc_gia import MUC_TIEU, QuanThe

LOAI = ("ma", "tl", "hoc")
ESS_TOI_THIEU = 40


class KhoMau:
    ten = "Kho người mẫu"

    def __init__(self, dt: DoThi, K=4000, ten: str | None = None):
        self.dt, self.K, self.ten = dt, K, ten or self.ten
        self.G = np.zeros((dt.L, dt.U), np.float32)
        self.G[np.arange(dt.L), dt.cum] = 1
        self.moc = [dt.cum[dt.so(m)] for m in MOC.values()]

    def khop(self, q: QuanThe, kho: QuanThe | None = None):
        kho = q if kho is None else kho
        rng = np.random.default_rng(0)
        i = rng.choice(kho.n, min(self.K, kho.n), replace=False)
        ti_le = (kho.nam_bai[i] @ self.G) / self.dt.so_bai
        day = np.column_stack([ti_le >= 0.5, np.maximum(kho.khai.nam[i], 1)])
        day, self.so_lan = np.unique(day, axis=0, return_counts=True)
        self.mau, self.nam = day[:, :-1].astype(bool), day[:, -1]
        self.log_tn = np.log(self.so_lan / self.so_lan.sum())
        tl_q = (q.nam_bai @ self.G) / self.dt.so_bai
        k = tl_q >= 0.5
        self.bai_khi = np.array([tl_q[~k].mean(), tl_q[k].mean()])
        ky = k[:, self.dt.cum]
        self.p_dung = {}
        for ten in LOAI:
            d, s = getattr(q, f"{ten}_dung"), getattr(q, f"{ten}_sai")
            self.p_dung[ten] = np.array([((d * m).sum() + 1) / (((d + s) * m).sum() + 2) for m in (~ky, ky)])
        hoi = q.khai.da_hoi
        self.p_khai = np.array([[(q.khai.moc[hoi, v] * m).sum() / max(m.sum(), 1) for m in (~k[hoi, c], k[hoi, c])]
                                for v, c in enumerate(self.moc)])
        return self

    LECH_NAM = 0.7
    NHO_HO, DUNG_KHI_NHO = 0.05, 0.92

    def log_kha_nang(self, q: QuanThe) -> tuple[np.ndarray, np.ndarray]:
        mau = self.mau.astype(np.float32)
        nen, hoi_nhanh = np.zeros((q.n, len(mau))), np.zeros((q.n, len(mau)))
        for ten in LOAI:
            p0, p1 = self.p_dung[ten]
            dich = nen if ten == "hoc" else hoi_nhanh
            for m, a0, a1 in ((getattr(q, f"{ten}_dung"), p0, p1), (getattr(q, f"{ten}_sai"), 1 - p0, 1 - p1)):
                e = m @ self.G
                dich += e.sum(1, keepdims=True) * np.log(a0) + (e @ mau.T) * (np.log(a1) - np.log(a0))
        hoi = q.khai.da_hoi[:, None]
        for v, c in enumerate(self.moc):
            p = self.p_khai[v][self.mau[:, c].astype(int)]
            nen += hoi * np.where(q.khai.moc[:, v][:, None], np.log(p)[None], np.log(1 - p)[None])
        nen -= (q.khai.nam > 0)[:, None] * self.LECH_NAM * np.abs(q.khai.nam[:, None] - self.nam[None])
        return nen, hoi_nhanh

    def trong_so(self, q: QuanThe) -> np.ndarray:
        nen, hoi_nhanh = self.log_kha_nang(q)
        dung, sai = ((getattr(q, f"ma_{d}") + getattr(q, f"tl_{d}")).sum(1) for d in ("dung", "sai"))
        nho = dung * np.log(self.DUNG_KHI_NHO) + sai * np.log(1 - self.DUNG_KHI_NHO)
        tu = np.log(1 - self.NHO_HO) + hoi_nhanh
        ll = nen + np.logaddexp(tu, (np.log(self.NHO_HO) + nho)[:, None])
        ra = np.zeros_like(ll)
        con, mu = np.arange(q.n), 1.0
        while len(con):
            w = self.log_tn + mu * ll[con]
            w = np.exp(w - w.max(1, keepdims=True))
            w /= w.sum(1, keepdims=True)
            ra[con] = w
            it = 1 / (w ** 2 / self.so_lan).sum(1) < ESS_TOI_THIEU
            if mu < 0.05:
                break
            con, mu = con[it], mu * 0.8
        return ra

    def cum(self, q):
        return self.trong_so(q) @ self.mau

    def doan(self, q):
        p = self.cum(q)
        return self.bai_khi[0] + (self.bai_khi[1] - self.bai_khi[0]) * p

    def bo_qua(self, q, gia=3.0):
        return (self.doan(q) > gia / (gia + 1)) & co_lam_dung(q, self.dt)

    def chon_cau(self, q: QuanThe, dd, da_hoi, so_bai, kieu="ma", gia=3.0) -> np.ndarray:
        W, X = self.trong_so(q), self.mau.astype(np.float64)
        a, b = self.bai_khi[0], self.bai_khi[1] - self.bai_khi[0]
        r0, r1 = self.p_dung[kieu]
        ra = np.full(q.n, -1)
        for m in np.unique(q.khai.muc_tieu):
            hang = np.where(q.khai.muc_tieu == m)[0]
            u = np.where(dd[hang[0]] >= 0)[0]
            Xu = X[:, u]
            sb = so_bai[hang[0], u]
            for i in hang:
                con = ~da_hoi[i, u]
                if not con.any():
                    continue
                M = (Xu * W[i][:, None]).T @ Xu
                p = np.diag(M)
                loi = np.zeros(len(u))
                for s0, s1 in ((r0, r1), (1 - r0, 1 - r1)):
                    tong = s0 + (s1 - s0) * p
                    sau = (s0 * p[None] + (s1 - s0) * M) / tong[:, None]
                    p_bai = a + b * sau
                    loi += tong * (np.minimum(gia * (1 - p_bai), p_bai) * sb).sum(1)
                loi[~con] = np.inf
                ra[i] = u[np.argmin(loi)]
        return ra
