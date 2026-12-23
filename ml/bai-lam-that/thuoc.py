"""Thước đo, và khoảng tin cậy 95% lấy mẫu lại theo NGƯỜI (các lần làm của một người không độc lập với nhau)."""
from __future__ import annotations

import numpy as np


def auc(p, y) -> float:
    _, vi, dem = np.unique(p, return_inverse=True, return_counts=True)
    cuoi = np.cumsum(dem)
    hang = ((cuoi - dem + 1 + cuoi) / 2)[vi]
    n1 = y.sum()
    n0 = len(y) - n1
    return float((hang[y == 1].sum() - n1 * (n1 + 1) / 2) / (n1 * n0))


def auc_trong_cau(p, y, cau) -> float:
    """AUC giữa những người cùng làm MỘT câu: biết câu nào khó không giúp được gì, nên đây mới là phần hiểu người học."""
    tong = nang = 0.0
    for c in np.unique(cau):
        m = cau == c
        a = y[m].sum()
        b = m.sum() - a
        if a and b:
            w = a * b / (a + b)
            tong, nang = tong + w * auc(p[m], y[m]), nang + w
    return tong / nang


def log_loss(p, y) -> float:
    return float(-np.log(np.clip(np.where(y == 1, p, 1 - p), 1e-6, 1)).mean())


def ece(p, y, khoang=10) -> float:
    o = np.minimum((p * khoang).astype(int), khoang - 1)
    return float(np.abs(np.bincount(o, p, khoang) - np.bincount(o, y, khoang)).sum() / len(y))


THUOC = {
    "auc": lambda p, y, c: auc(p, y),
    "auc_trong_cau": auc_trong_cau,
    "log_loss": lambda p, y, c: log_loss(p, y),
}


def lay_lai(P: dict[str, np.ndarray], y, cau, chu, *, lan=2000, hat=0) -> dict[str, dict[str, np.ndarray]]:
    """`chu`: mỗi lần làm là của người thứ mấy. Mọi cách đoán dùng chung một lượt lấy mẫu, để so theo cặp."""
    rng = np.random.default_rng(hat)
    n = int(chu.max()) + 1
    cua = [np.flatnonzero(chu == i) for i in range(n)]
    ra = {k: {t: np.empty(lan) for t in THUOC} for k in P}
    for z in range(lan):
        i = np.concatenate([cua[u] for u in rng.integers(0, n, n)])
        for k, p in P.items():
            for t, f in THUOC.items():
                ra[k][t][z] = f(p[i], y[i], cau[i])
    return ra


def khoang(a) -> list[float]:
    return [float(np.quantile(a, 0.025)), float(np.quantile(a, 0.975))]
