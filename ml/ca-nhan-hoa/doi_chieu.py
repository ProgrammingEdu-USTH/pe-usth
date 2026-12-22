"""Bộ đáp án để bản TypeScript trong trình duyệt phải tính ra đúng như bản Python này."""
from __future__ import annotations

import numpy as np

from do_thi import MOC
from hoi import bai_dai_dien
from nguoi_hoc_gia import MUC_TIEU, q2_nang_luc, sinh
from uoc_luong import so_bai_duong


def dung(mh, dt, n=30):
    q = sinh(q2_nang_luc, 77, 1, n, dt)
    dd = np.stack([bai_dai_dien(dt, dt.duong(m)) for m in MUC_TIEU])[q.khai.muc_tieu]
    p, bo = mh.doan(q), mh.bo_qua(q)
    hoi = mh.chon_cau(q, dd, np.zeros((n, dt.U), bool), so_bai_duong(q, dt))
    ten = ("ma_dung", "ma_sai", "tl_dung", "tl_sai", "hoc_dung", "hoc_sai")
    return {
        "cum": [[dt.ma[i] for i in np.where(dt.cum == u)[0]] for u in range(dt.U)],
        "nguoi": [{
            "da_hoi": bool(q.khai.da_hoi[i]), "nam": int(q.khai.nam[i]), "moc": [m for m, c in zip(MOC, q.khai.moc[i]) if c],
            "muc_tieu": MUC_TIEU[q.khai.muc_tieu[i]],
            "bang_chung": {t: [dt.ma[l] for l in np.where(getattr(q, t)[i])[0]] for t in ten},
            "p": [round(float(x), 5) for x in p[i]],
            "bo": np.where(bo[i])[0].tolist(),
            "hoi_tiep": int(hoi[i]),
        } for i in range(n)],
    }
