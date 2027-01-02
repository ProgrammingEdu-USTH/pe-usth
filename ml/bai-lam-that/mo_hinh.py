from __future__ import annotations

import numpy as np

from nap import Lan

CO_VE = 4.0


def sigmoid(z):
    return 1 / (1 + np.exp(-np.clip(z, -30, 30)))


def logit(p):
    return np.log(p / (1 - p))


def do_kho(chuoi: list[list[Lan]], so_cau: int) -> np.ndarray:
    cau = np.array([x.cau for q in chuoi for x in q])
    dung = np.array([x.dung for q in chuoi for x in q], float)
    n, s = np.bincount(cau, minlength=so_cau), np.bincount(cau, dung, minlength=so_cau)
    return np.clip((s + CO_VE * dung.mean()) / (n + CO_VE), 0.02, 0.98)


def theo_luot(q: list[Lan]):
    i = 0
    while i < len(q):
        j = i
        while j < len(q) and q[j].luc == q[i].luc:
            j += 1
        yield i, j
        i = j


def elo(q, p, phan, k=0.5):
    ra, suc = np.zeros(len(q)), 0.0
    for i, j in theo_luot(q):
        ra[i:j] = suc
        for x in q[i:j]:
            suc += k * (x.dung - sigmoid(logit(p[x.cau]) + suc))
    return ra


def luat_pe(q, p, phan):
    ra, muc = np.zeros(len(q)), {}
    for i, j in theo_luot(q):
        ra[i:j] = [muc.get(phan[x.cau], 0.6) for x in q[i:j]]
        for x in q[i:j]:
            muc[phan[x.cau]] = 0.9 if x.dung else 0.35
    return ra


def _suc(q, p, gia_tri):
    ra = np.zeros(len(q))
    for i, j in theo_luot(q):
        truoc = q[:i]
        ra[i:j] = sum(gia_tri(x, q[i].luc) for x in truoc) / (sum(p[x.cau] * (1 - p[x.cau]) for x in truoc) + 2)
    return ra


def suc_deu(q, p, phan):
    return _suc(q, p, lambda x, _: x.dung - p[x.cau])


def sua_lau(q, p, phan):
    return _suc(q, p, lambda x, luc: np.log(x.so_sai) if not x.dung and x.luc_cuoi < luc else 0.0)


CACH = {
    "do-kho": [],
    "luat-pe": [luat_pe],
    "elo": [elo],
    "ung-vien": [elo, suc_deu, sua_lau],
}
TEN = {
    "do-kho": "Chỉ biết câu nào khó",
    "luat-pe": "Luật của PE, phỏng theo",
    "elo": "Elo",
    "ung-vien": "Mô hình ứng viên",
}


def dac_trung(cach: str, chuoi, p, phan) -> np.ndarray:
    return np.vstack([np.column_stack([np.ones(len(q)), logit(p[[x.cau for x in q]]), *(f(q, p, phan) for f in CACH[cach])]) for q in chuoi])


def dung(chuoi) -> np.ndarray:
    return np.array([x.dung for q in chuoi for x in q], float)


def hoi_quy(X, y, lam=1.0) -> np.ndarray:
    w, L = np.zeros(X.shape[1]), lam * np.eye(X.shape[1])
    L[0, 0] = 1e-3
    for _ in range(25):
        p = sigmoid(X @ w)
        w = w - np.linalg.solve((X * (p * (1 - p))[:, None]).T @ X + L, X.T @ (p - y) + L @ w)
    return w


def hoc_roi_doan(cach: str, hoc, thu, phan) -> tuple[np.ndarray, np.ndarray]:
    so_cau = len(phan)
    X, y = [], []
    for f in range(5):
        ngoai = [q for i, q in enumerate(hoc) if i % 5 != f]
        trong = [q for i, q in enumerate(hoc) if i % 5 == f]
        X.append(dac_trung(cach, trong, do_kho(ngoai, so_cau), phan))
        y.append(dung(trong))
    w = hoi_quy(np.vstack(X), np.concatenate(y))
    return sigmoid(dac_trung(cach, thu, do_kho(hoc, so_cau), phan) @ w), w
