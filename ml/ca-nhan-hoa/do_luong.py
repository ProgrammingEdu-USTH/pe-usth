"""Thước đo ở mức bài học, và khoảng tin cậy lấy mẫu lại theo NHÓM THAM SỐ."""
from __future__ import annotations

import numpy as np


def ece(p, y, khoang=10) -> float:
    o = np.minimum((p * khoang).astype(int), khoang - 1)
    n = np.bincount(o, minlength=khoang)
    lech = np.abs(np.bincount(o, p, khoang) - np.bincount(o, y, khoang))
    return float(lech.sum() / n.sum())


def theo_nguoi(P, bo, z, mat_na, gia=3.0) -> dict[str, np.ndarray]:
    """Mỗi người một con số cho từng thước đo. `P`: n×L xác suất; `bo`: n×L bài được bảo bỏ qua; `mat_na`: bài được tính."""
    so = np.maximum(mat_na.sum(1), 1)
    pc = np.clip(P, 1e-4, 1 - 1e-4)
    nham = (bo & ~z & mat_na).sum(1).astype(float)
    thua = (~bo & z & mat_na).sum(1).astype(float)
    return {
        "brier": (((P - z) ** 2) * mat_na).sum(1) / so,
        "log_loss": (-np.where(z, np.log(pc), np.log(1 - pc)) * mat_na).sum(1) / so,
        "bo_nham": nham,
        "hoc_thua": thua,
        "duoc_bo": (bo & mat_na).sum(1).astype(float),
        "chi_phi": gia * nham + thua,
    }


def khoang(hieu, nhom, hat=0, lan=1000) -> tuple[float, float, float]:
    """(trung bình, cận dưới, cận trên) 95% của hiệu số, lấy mẫu lại theo nhóm tham số."""
    tb_nhom = np.array([hieu[nhom == g].mean() for g in np.unique(nhom)])
    rng = np.random.default_rng(hat)
    n = len(tb_nhom)
    tb = np.array([tb_nhom[rng.integers(0, n, n)].mean() for _ in range(lan)])
    return float(tb_nhom.mean()), float(np.quantile(tb, 0.025)), float(np.quantile(tb, 0.975))
