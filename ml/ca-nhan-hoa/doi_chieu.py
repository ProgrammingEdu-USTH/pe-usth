"""Bộ đáp án để bản TypeScript trong trình duyệt phải tính ra đúng như bản Python này."""
from __future__ import annotations

import numpy as np

from do_thi import MOC
from hoi import MUC_TIEU, bai_dai_dien, chon_theo_mo_hinh
from nguoi_hoc_gia import q2_nang_luc, sinh


def dung(mh, dt, n=30):
    q = sinh(q2_nang_luc, 77, 1, n, dt)
    p = mh.doan(q)
    dd = np.stack([bai_dai_dien(dt, dt.duong(m)) for m in MUC_TIEU])[q.khai.muc_tieu]
    so_bai = np.stack([np.bincount(dt.cum, dt.duong(m), dt.U) for m in MUC_TIEU])[q.khai.muc_tieu]
    hoi = chon_theo_mo_hinh(mh, q, dt, dd, np.zeros((n, dt.U), bool), so_bai)
    ten = ("ma_dung", "ma_sai", "tl_dung", "tl_sai", "hoc_dung", "hoc_sai")
    return {
        "cum": [[dt.ma[i] for i in np.where(dt.cum == u)[0]] for u in range(dt.U)],
        "nguoi": [{
            "da_hoi": bool(q.khai.da_hoi[i]), "nam": int(q.khai.nam[i]), "moc": [m for m, c in zip(MOC, q.khai.moc[i]) if c],
            "muc_tieu": MUC_TIEU[q.khai.muc_tieu[i]],
            "bang_chung": {t: [dt.ma[l] for l in np.where(getattr(q, t)[i])[0]] for t in ten},
            "p": [round(float(x), 5) for x in p[i]],
            "hoi_tiep": dt.ma[dd[i, hoi[i]]] if hoi[i] >= 0 else None,
        } for i in range(n)],
    }
