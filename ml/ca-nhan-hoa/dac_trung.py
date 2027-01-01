from __future__ import annotations

import numpy as np

from do_thi import MANG, MOC, DoThi
from nguoi_hoc_gia import Khai, QuanThe

TEN = (
    *(f"nen:{m}" for m in MANG),
    "do_sau",
    "nam_hoc",
    "khai_co",
    "khai_khong_trong",
    "khai_khong_tren",
    "khai_khac",
    "khai_khong_viec_nao",
    "tu_ma_dung", "tu_ma_sai", "tu_tl_dung", "tu_tl_sai",
    "sau_ma_dung", "sau_tl_dung",
    "truoc_ma_sai", "truoc_tl_sai",
    "mang_dung", "mang_sai",
    "ngoai_dung", "ngoai_sai",
    "hoc_dung", "hoc_sai",
)


def bao_hoa(x):
    return 1 - np.exp2(-x)


def dac_trung(q: QuanThe, dt: DoThi) -> np.ndarray:
    n, U = q.n, dt.U
    G = np.zeros((dt.L, U), np.float32)
    G[np.arange(dt.L), dt.cum] = 1
    x = np.zeros((n, U, len(TEN)), np.float32)
    dat = lambda ten, v: x.__setitem__((slice(None), slice(None), TEN.index(ten)), v)

    for u in range(U):
        x[:, u, dt.mang[u]] = 1
    dat("do_sau", np.broadcast_to(dt.sau_dau, (n, U)))
    dat("nam_hoc", np.maximum(q.khai.nam - 1, 0)[:, None] / 3)

    moc = [dt.so(m) for m in MOC.values()]
    trong = np.maximum(dt.sau[moc], G[moc] * 1.0)
    tren = dt.truoc[moc]
    co, hoi = q.khai.moc.astype(np.float32), q.khai.da_hoi[:, None]
    khai_co = (co[:, :, None] * trong[None]).max(1)
    khong = (1 - co) * hoi
    dat("khai_co", khai_co)
    dat("khai_khong_trong", np.maximum((khong[:, :, None] * trong[None]).max(1) - khai_co, 0))
    dat("khai_khong_tren", (khong[:, :, None] * tren[None]).max(1))
    dat("khai_khong_viec_nao", (hoi & (q.khai.moc.sum(1, keepdims=True) == 0)).astype(np.float32))
    dat("khai_khac", bao_hoa(co.sum(1))[:, None] * (1 - khai_co))

    for ten, m in (("tu_ma_dung", q.ma_dung), ("tu_ma_sai", q.ma_sai), ("tu_tl_dung", q.tl_dung), ("tu_tl_sai", q.tl_sai)):
        dat(ten, bao_hoa(m @ G))
    tl_dung, tl_sai = q.tl_dung + q.hoc_dung, q.tl_sai + q.hoc_sai
    dat("sau_ma_dung", bao_hoa(q.ma_dung @ dt.sau))
    dat("sau_tl_dung", bao_hoa(tl_dung @ dt.sau))
    dat("truoc_ma_sai", bao_hoa(q.ma_sai @ dt.truoc))
    dat("truoc_tl_sai", bao_hoa(tl_sai @ dt.truoc))
    M = np.eye(len(MANG), dtype=np.float32)[dt.mang]
    for duoi, m in (("dung", q.ma_dung + tl_dung), ("sai", q.ma_sai + tl_sai)):
        cum = m @ G
        theo_mang = cum @ M
        dat(f"mang_{duoi}", bao_hoa(theo_mang[:, dt.mang] - cum))
        dat(f"ngoai_{duoi}", bao_hoa(theo_mang.sum(1, keepdims=True) - theo_mang[:, dt.mang]))
    dat("hoc_dung", (q.hoc_dung @ G) / dt.so_bai)
    dat("hoc_sai", (q.hoc_sai @ G) / dt.so_bai)
    return x


def co_lam_dung(q: QuanThe, dt: DoThi) -> np.ndarray:
    G = np.zeros((dt.L, dt.U), np.float32)
    G[np.arange(dt.L), dt.cum] = 1
    return ((q.ma_dung + q.tl_dung + q.hoc_dung) @ (G + (dt.sau >= 0.5))) > 0


def nhan(q: QuanThe, dt: DoThi) -> tuple[np.ndarray, np.ndarray]:
    G = np.zeros((dt.L, dt.U), np.float32)
    G[np.arange(dt.L), dt.cum] = 1
    con = chua_biet_truc_tiep(q)
    so = con @ G
    return np.divide((q.nam_bai * con) @ G, so, out=np.zeros_like(so), where=so > 0), so


def chua_biet_truc_tiep(q: QuanThe) -> np.ndarray:
    return ((q.ma_dung + q.ma_sai + q.tl_dung + q.tl_sai + q.hoc_dung + q.hoc_sai) == 0).astype(np.float32)


def khai_rong(n: int) -> Khai:
    return Khai(np.zeros(n, bool), np.zeros(n, int), np.zeros((n, len(MOC)), bool), np.zeros(n, int))
