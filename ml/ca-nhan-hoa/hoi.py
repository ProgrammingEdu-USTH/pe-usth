"""Hỏi nhanh: cách chọn câu của luật, và vòng hỏi chung cho mọi cách chọn. Cách của mô hình ở `kho_mau.py`."""
from __future__ import annotations

import numpy as np

from dac_trung import chua_biet_truc_tiep
from do_thi import DoThi
from nguoi_hoc_gia import MUC_TIEU, QuanThe, tra_loi

# Khoảng đoán trúng và trượt tay của người giả lập. "ma" là câu phải tự gõ kết quả của một đoạn mã (gần như không đoán trúng
# được), "tl" là câu chọn đáp án có sẵn. Đây là giả định, chưa đo trên người thật.
KHOANG = {"ma": ((0.0, 0.08), (0.05, 0.30)), "tl": ((0.10, 0.35), (0.03, 0.20))}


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


def cat(q: QuanThe, i) -> QuanThe:
    from nguoi_hoc_gia import Khai
    k = Khai(q.khai.da_hoi[i], q.khai.nam[i], q.khai.moc[i], q.khai.muc_tieu[i])
    return QuanThe(q.nam_bai[i], k, q.nhom[i], *(getattr(q, t)[i].copy() for t in ("ma_dung", "ma_sai", "tl_dung", "tl_sai", "hoc_dung", "hoc_sai")),
                   *(None if v is None else v[i] for v in (q.doan, q.truot)))


def hoi(q: QuanThe, dt: DoThi, chon, so_cau, hat: int, kieu="ma"):
    """Hỏi `so_cau` câu rồi trả hồ sơ đã có câu trả lời; đưa một dãy mốc thì trả dict {mốc: hồ sơ}.

    Cùng `hat` thì cùng người, cùng bài ra cùng câu trả lời với mọi cách chọn câu.
    """
    moc = (so_cau,) if isinstance(so_cau, int) else tuple(so_cau)
    q = cat(q, np.arange(q.n))
    rng = np.random.default_rng(hat)
    doan, truot = (rng.uniform(*k, q.nhom.max() + 1)[q.nhom] for k in KHOANG[kieu])
    doan = doan if q.doan is None else q.doan
    truot = truot if q.truot is None else q.truot
    san = tra_loi(rng, q.nam_bai, doan[:, None], truot[:, None])
    dd = np.stack([bai_dai_dien(dt, dt.duong(m)) for m in MUC_TIEU])[q.khai.muc_tieu]
    da_hoi = np.zeros((q.n, dt.U), bool)
    ra = {0: cat(q, np.arange(q.n))} if 0 in moc else {}
    for k in range(1, max(moc) + 1):
        u = chon(q, dd, da_hoi)
        i = np.where(u >= 0)[0]
        l = dd[i, u[i]]
        d = san[i, l]
        getattr(q, f"{kieu}_dung")[i[d], l[d]] += 1
        getattr(q, f"{kieu}_sai")[i[~d], l[~d]] += 1
        da_hoi[i, u[i]] = True
        if k in moc:
            ra[k] = cat(q, np.arange(q.n))
    return ra[so_cau] if isinstance(so_cau, int) else ra


def bai_tren_duong(q: QuanThe, dt: DoThi) -> np.ndarray:
    """n×L: bài trên lộ trình của từng người mà chưa có kết quả trực tiếp. Chỉ các bài này mới cần đoán."""
    return np.stack([dt.duong(m) for m in MUC_TIEU])[q.khai.muc_tieu] & (chua_biet_truc_tiep(q) > 0)
