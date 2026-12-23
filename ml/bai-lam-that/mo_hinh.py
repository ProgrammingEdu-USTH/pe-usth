"""Các cách đoán "người này có làm đúng ngay lần đầu câu kế tiếp không".

Mọi cách đều được biết ĐỘ KHÓ của câu như nhau, và đều qua cùng một bước hồi quy logistic, nên chênh lệch giữa chúng chỉ
còn là phần hiểu về NGƯỜI HỌC. Dữ kiện của một lần làm chỉ lấy từ các lần nộp TRƯỚC lần đó; các câu nộp cùng một lúc không
được nhìn nhau.
"""
from __future__ import annotations

import numpy as np

from nap import Lan

CO_VE = 4.0  # độ khó của câu ít người làm được kéo về mức chung, như có thêm 4 người ở mức chung


def sigmoid(z):
    return 1 / (1 + np.exp(-np.clip(z, -30, 30)))


def logit(p):
    return np.log(p / (1 - p))


def do_kho(chuoi: list[list[Lan]], so_cau: int) -> np.ndarray:
    """Tỉ lệ làm đúng ngay lần đầu của từng câu, chỉ tính trên các chuỗi được đưa vào."""
    cau = np.array([x.cau for q in chuoi for x in q])
    dung = np.array([x.dung for q in chuoi for x in q], float)
    n, s = np.bincount(cau, minlength=so_cau), np.bincount(cau, dung, minlength=so_cau)
    return np.clip((s + CO_VE * dung.mean()) / (n + CO_VE), 0.02, 0.98)


def theo_luot(q: list[Lan]):
    """Các đoạn [i, j) nộp cùng một lúc, theo thứ tự thời gian."""
    i = 0
    while i < len(q):
        j = i
        while j < len(q) and q[j].luc == q[i].luc:
            j += 1
        yield i, j
        i = j


def elo(q, p, phan, k=0.5):
    """Một con số về sức của người học, cộng trừ sau mỗi lần làm theo mức bất ngờ của kết quả."""
    ra, suc = np.zeros(len(q)), 0.0
    for i, j in theo_luot(q):
        ra[i:j] = suc
        for x in q[i:j]:
            suc += k * (x.dung - sigmoid(logit(p[x.cau]) + suc))
    return ra


def luat_pe(q, p, phan):
    """Phỏng theo luật trên web (goi-y.ts): đúng thì coi như nắm 0,9, sai thì 0,35, chưa có gì thì 0,6. Web xét từng BÀI HỌC;
    ProgFeed không có bài học nên ở đây xét từng phần, lấy lần gần nhất."""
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
    """Như Elo nhưng mọi lần làm nặng như nhau, lần cũ không phai."""
    return _suc(q, p, lambda x, _: x.dung - p[x.cau])


def sua_lau(q, p, phan):
    """Câu sai lần đầu thì phải nộp sai bao nhiêu lần nữa. Chỉ tính câu đã thôi sửa trước lúc đoán."""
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
    """Học trên `hoc`, trả xác suất cho `thu` và các hệ số. Không nhìn đáp án của `thu`.

    Dữ kiện của người trong tập học tính bằng độ khó từ những người KHÁC (5 phần), giống tình huống của người lạ.
    """
    so_cau = len(phan)
    X, y = [], []
    for f in range(5):
        ngoai = [q for i, q in enumerate(hoc) if i % 5 != f]
        trong = [q for i, q in enumerate(hoc) if i % 5 == f]
        X.append(dac_trung(cach, trong, do_kho(ngoai, so_cau), phan))
        y.append(dung(trong))
    w = hoi_quy(np.vstack(X), np.concatenate(y))
    return sigmoid(dac_trung(cach, thu, do_kho(hoc, so_cau), phan) @ w), w
