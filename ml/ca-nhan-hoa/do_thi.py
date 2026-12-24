from __future__ import annotations

import hashlib
import json
import math
from dataclasses import dataclass
from pathlib import Path

import numpy as np

GOC = Path(__file__).resolve().parents[2]
TEP_DO_THI = GOC / "frontend/src/lib/lo-trinh/can-hoc-truoc.json"
KHOA = ("python_advanced", "database", "database_advanced", "machine_learning")
COC = 8
MANG = ("py-nen", "py-du-lieu", "py-ung-dung", "db", "db-nang-cao", "ml")
MOC = {"ham-vong-lap": "PY18", "numpy": "NP16", "pandas": "PD14", "sql-group-by": "S07"}
DICH = {
    "du-lieu": ("TH07", "VZ15", "S08"),
    "nhieu-mang": ("PY18", "PD14", "VZ04", "S07", "NP16", "ML04", "ML12"),
}


def _mang(khoa: str, phan: int) -> int:
    if khoa == "python_advanced":
        return 0 if phan == 1 else (1 if phan in (2, 3, 4, 9, 10, 11) else 2)
    return {"database": 3, "database_advanced": 4, "machine_learning": 5}[khoa]


@dataclass(frozen=True)
class DoThi:
    ma: list[str]
    can: list[list[int]]
    bao: np.ndarray
    cum: np.ndarray
    so_bai: np.ndarray
    mang: np.ndarray
    sau: np.ndarray
    truoc: np.ndarray
    sau_dau: np.ndarray
    ten_cum: list[str]
    dau_van_tay: str

    @property
    def L(self) -> int:
        return len(self.ma)

    @property
    def U(self) -> int:
        return len(self.so_bai)

    def so(self, ma: str) -> int:
        return self.ma.index(ma)

    def duong(self, muc_tieu: str) -> np.ndarray:
        m = np.zeros(self.L, bool)
        for d in DICH[muc_tieu]:
            i = self.so(d)
            m[i] = True
            m |= self.bao[i].astype(bool)
        return m


def nap(tep: Path = TEP_DO_THI) -> DoThi:
    tho = tep.read_bytes().replace(b"\r\n", b"\n")
    raw = json.loads(tho)
    ma: list[str] = []
    khoa_phan: list[tuple[str, int]] = []
    can_ma: list[list[str]] = []
    for k in KHOA:
        for m, phan, _phut, can in raw[k]:
            ma.append(m)
            khoa_phan.append((k, phan))
            can_ma.append(can)
    so = {m: i for i, m in enumerate(ma)}
    can = [[so[c] for c in cs] for cs in can_ma]
    L = len(ma)

    bao = np.zeros((L, L), np.float32)
    for a in range(L):
        ngan = list(can[a])
        while ngan:
            b = ngan.pop()
            if b == a:
                raise ValueError(f"quan hệ học trước có vòng tại {ma[a]}")
            if bao[a, b]:
                continue
            bao[a, b] = 1
            ngan.extend(can[b])

    cum = np.zeros(L, int)
    so_bai: list[int] = []
    mang: list[int] = []
    ten: list[str] = []
    for kp in dict.fromkeys(khoa_phan):
        bai = [i for i in range(L) if khoa_phan[i] == kp]
        n = math.ceil(len(bai) / COC)
        for doan in np.array_split(np.array(bai), n):
            u = len(so_bai)
            cum[doan] = u
            so_bai.append(len(doan))
            mang.append(_mang(*kp))
            ten.append(f"{ma[doan[0]]}-{ma[doan[-1]]}" if len(doan) > 1 else ma[doan[0]])
    U = len(so_bai)
    sb = np.array(so_bai, float)
    G = np.zeros((L, U), np.float32)
    G[np.arange(L), cum] = 1
    sau = (bao @ G) / sb
    truoc = (bao.T @ G) / sb
    sau[np.arange(L), cum] = 0
    truoc[np.arange(L), cum] = 0
    sau_dau = (G.T @ bao.sum(1)) / sb / 100
    return DoThi(ma, can, bao, cum, np.array(so_bai), np.array(mang), sau.astype(np.float32), truoc.astype(np.float32),
                 sau_dau, ten, hashlib.sha256(tho).hexdigest()[:16])
