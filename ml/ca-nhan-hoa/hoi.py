"""Chọn câu hỏi nhanh tiếp theo: hai cách, để so với nhau."""
from __future__ import annotations

import numpy as np

from dac_trung import chua_biet_truc_tiep
from do_thi import DoThi
from nguoi_hoc_gia import MUC_TIEU, QuanThe, tra_loi

GIA_BO_NHAM = 3.0
DOAN, TRUOT = 0.2, 0.1  # mức đoán trúng và trượt tay mà bộ chọn câu GIẢ ĐỊNH; người thật có thể khác


def chi_phi(p, gia=GIA_BO_NHAM):
    """Chi phí mong đợi của quyết định tốt nhất ở mức p: bỏ qua thì sợ bỏ nhầm, bắt học thì sợ học thừa."""
    return np.minimum(gia * (1 - p), p)


def bai_dai_dien(dt: DoThi, duong: np.ndarray) -> np.ndarray:
    """Mỗi cụm trên lộ trình hỏi ở bài CUỐI của cụm: làm được bài cuối thì thường làm được các bài trước nó. -1: ngoài lộ trình."""
    ra = np.full(dt.U, -1)
    for l in np.where(duong)[0]:
        ra[dt.cum[l]] = l
    return ra


def chon_theo_luat(luat, q: QuanThe, dt, dd, da_hoi) -> np.ndarray:
    """Kiểm việc đã khai ở chỗ sâu nhất trước, hết việc khai thì hỏi vào giữa phần chưa rõ (tìm nhị phân)."""
    th = luat.truong_hop(q)
    ra = np.full(q.n, -1)
    for i in range(q.n):
        con = np.where((dd[i] >= 0) & ~da_hoi[i])[0]
        khai = con[th[i, con] == 4]
        mo = con[th[i, con] >= 5]
        if len(khai):
            ra[i] = khai[np.argmax(dt.sau_dau[khai])]
        elif len(mo):
            ra[i] = mo[np.argsort(dt.sau_dau[mo], kind="stable")[len(mo) // 2]]
    return ra


def chon_theo_mo_hinh(mh, q: QuanThe, dt, dd, da_hoi, so_bai) -> np.ndarray:
    """Hỏi câu mà câu trả lời, dù đúng hay sai, làm giảm chi phí mong đợi nhiều nhất trên lộ trình của người đó."""
    p = mh.doan(q)
    nay = (chi_phi(p) * so_bai).sum(1)
    loi = np.full((q.n, dt.U), -np.inf)
    for u in range(dt.U):
        hang = np.where((dd[:, u] >= 0) & ~da_hoi[:, u])[0]
        if not len(hang):
            continue
        bai = dd[hang, u]
        pd = DOAN + (1 - DOAN - TRUOT) * p[hang, u]
        sau = np.zeros(len(hang))
        for dung, xs in ((True, pd), (False, 1 - pd)):
            con = cat(q, hang)
            (con.tl_dung if dung else con.tl_sai)[np.arange(len(hang)), bai] += 1
            sau += xs * (chi_phi(mh.doan(con)) * so_bai[hang]).sum(1)
        loi[hang, u] = nay[hang] - sau
    ra = loi.argmax(1)
    ra[~np.isfinite(loi.max(1))] = -1
    return ra


def cat(q: QuanThe, i) -> QuanThe:
    from nguoi_hoc_gia import Khai
    k = Khai(q.khai.da_hoi[i], q.khai.nam[i], q.khai.moc[i], q.khai.muc_tieu[i])
    return QuanThe(q.nam_bai[i], k, q.nhom[i], *(getattr(q, t)[i].copy() for t in ("ma_dung", "ma_sai", "tl_dung", "tl_sai", "hoc_dung", "hoc_sai")),
                   *(None if v is None else v[i] for v in (q.doan, q.truot)))


def hoi(q: QuanThe, dt: DoThi, chon, so_cau: int, hat: int, bai_ngau_nhien=False) -> QuanThe:
    """Hỏi `so_cau` câu rồi trả hồ sơ đã có câu trả lời. Cùng `hat` thì cùng người, cùng bài ra cùng câu trả lời với mọi cách chọn."""
    q = cat(q, np.arange(q.n))
    rng = np.random.default_rng(hat)
    doan, truot = rng.uniform(0.10, 0.35, q.nhom.max() + 1)[q.nhom], rng.uniform(0.03, 0.20, q.nhom.max() + 1)[q.nhom]
    doan = doan if q.doan is None else q.doan
    truot = truot if q.truot is None else q.truot
    san = tra_loi(rng, q.nam_bai, doan[:, None], truot[:, None])
    dd = np.stack([bai_dai_dien(dt, dt.duong(m)) for m in MUC_TIEU])[q.khai.muc_tieu]
    da_hoi = np.zeros((q.n, dt.U), bool)
    for _ in range(so_cau):
        u = chon(q, dd, da_hoi)
        i = np.where(u >= 0)[0]
        l = dd[i, u[i]]
        d = san[i, l]
        q.tl_dung[i[d], l[d]] += 1
        q.tl_sai[i[~d], l[~d]] += 1
        da_hoi[i, u[i]] = True
    return q


def bai_tren_duong(q: QuanThe, dt: DoThi) -> np.ndarray:
    """n×L: bài trên lộ trình của từng người mà chưa có kết quả trực tiếp. Chỉ các bài này mới cần đoán."""
    return np.stack([dt.duong(m) for m in MUC_TIEU])[q.khai.muc_tieu] & (chua_biet_truc_tiep(q) > 0)
