from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

from do_thi import DICH, MOC, DoThi

TEN_MOC = tuple(MOC)
MUC_TIEU = tuple(DICH)


@dataclass
class Khai:
    da_hoi: np.ndarray
    nam: np.ndarray
    moc: np.ndarray
    muc_tieu: np.ndarray


@dataclass
class QuanThe:
    nam_bai: np.ndarray
    khai: Khai
    nhom: np.ndarray
    ma_dung: np.ndarray = field(default=None)
    ma_sai: np.ndarray = field(default=None)
    tl_dung: np.ndarray = field(default=None)
    tl_sai: np.ndarray = field(default=None)
    hoc_dung: np.ndarray = field(default=None)
    hoc_sai: np.ndarray = field(default=None)
    doan: np.ndarray = field(default=None)
    truot: np.ndarray = field(default=None)

    def __post_init__(self):
        for t in ("ma_dung", "ma_sai", "tl_dung", "tl_sai", "hoc_dung", "hoc_sai"):
            if getattr(self, t) is None:
                setattr(self, t, np.zeros(self.nam_bai.shape, np.float32))

    @property
    def n(self) -> int:
        return len(self.nam_bai)


def ghep(ds: list[QuanThe]) -> QuanThe:
    k = Khai(*(np.concatenate([getattr(q.khai, t) for q in ds]) for t in ("da_hoi", "nam", "moc", "muc_tieu")))
    nhom, moc = [], 0
    for q in ds:
        nhom.append(q.nhom + moc)
        moc += q.nhom.max() + 1
    ten = ("ma_dung", "ma_sai", "tl_dung", "tl_sai", "hoc_dung", "hoc_sai")
    rieng = {t: np.concatenate([getattr(q, t) for q in ds]) for t in ("doan", "truot") if all(getattr(q, t) is not None for q in ds)}
    return QuanThe(np.concatenate([q.nam_bai for q in ds]), k, np.concatenate(nhom),
                   **{t: np.concatenate([getattr(q, t) for q in ds]) for t in ten}, **rieng)


def sig(x):
    return 1 / (1 + np.exp(-x))


def khai_khao_sat(rng, nam_bai, nam, dt: DoThi, khai_qua=None, khai_thieu=None, bo_qua=None) -> Khai:
    n = len(nam_bai)
    khai_qua = rng.uniform(0.02, 0.20) if khai_qua is None else khai_qua
    khai_thieu = rng.uniform(0.05, 0.35) if khai_thieu is None else khai_thieu
    bo_qua = rng.uniform(0.05, 0.30) if bo_qua is None else bo_qua
    that = nam_bai[:, [dt.so(m) for m in MOC.values()]]
    moc = np.where(that, rng.random((n, 4)) >= khai_thieu, rng.random((n, 4)) < khai_qua)
    da_hoi = rng.random(n) >= bo_qua
    muc_tieu = rng.integers(0, len(MUC_TIEU), n)
    return Khai(da_hoi, np.where(da_hoi, nam, 0), moc & da_hoi[:, None], muc_tieu)


def nam_hoc(rng, n) -> np.ndarray:
    return 1 + rng.choice(4, n, p=rng.dirichlet([4, 2, 2, 1]))


def lo_cho(rng, cum_biet: np.ndarray, dt: DoThi) -> np.ndarray:
    hong, le = rng.uniform(0, 0.15), rng.uniform(0, 0.08)
    k = cum_biet[:, dt.cum]
    return np.where(k, rng.random(k.shape) >= hong, rng.random(k.shape) < le)


def rong(ham):
    def moi(rng, n, dt):
        return ham(rng, n, dt, dich=rng.uniform(-2.0, 0.5), trang=rng.uniform(0, 0.8))
    moi.__name__ = ham.__name__ + "_rong"
    return moi


def nang_luc(rng, n, nam, lech_nam=None) -> np.ndarray:
    tb = rng.normal([0.0, -1.0, -1.2, -0.8, -2.0, -1.6], 0.5)
    lech = rng.uniform(0.1, 0.6) if lech_nam is None else lech_nam
    return tb + lech * (nam[:, None] - 1) + rng.normal(0, 0.9, (n, 1)) + rng.normal(0, 0.6, (n, 6))


def cum_theo_do_thi(rng, a, dt: DoThi, sau=None) -> np.ndarray:
    sau = _cum_can(dt) if sau is None else sau
    n = len(a)
    k = np.zeros((n, dt.U), bool)
    for u in _thu_tu(sau):
        du = k[:, sau[u]].all(1) if len(sau[u]) else np.ones(n, bool)
        k[:, u] = du & (rng.random(n) < sig(a[:, dt.mang[u]] + 1.0))
    return k


def _cum_can(dt: DoThi) -> list[np.ndarray]:
    r = np.zeros((dt.U, dt.U))
    for a in range(dt.L):
        for b in dt.can[a]:
            if dt.cum[a] != dt.cum[b]:
                r[dt.cum[a], dt.cum[b]] += 1
    return [np.where((r[u] > 0) & (r[u] >= r[:, u]) & ~((r[u] == r[:, u]) & (np.arange(dt.U) > u)))[0] for u in range(dt.U)]


def _thu_tu(can: list[np.ndarray]) -> list[int]:
    U, ra, xong = len(can), [], set()
    while len(ra) < U:
        moi = [u for u in range(U) if u not in xong and all(c in xong for c in can[u])]
        if not moi:
            moi = [min(u for u in range(U) if u not in xong)]
        ra += moi
        xong |= set(moi)
    return ra


def co_nen(rng, n, trang) -> np.ndarray:
    return (rng.random(n) >= trang)[:, None] if trang else np.ones((n, 1), bool)


def q1_theo_do_thi(rng, n, dt, dich=0.0, trang=0.0):
    nam = nam_hoc(rng, n)
    z = lo_cho(rng, cum_theo_do_thi(rng, nang_luc(rng, n, nam) + dich, dt) & co_nen(rng, n, trang), dt)
    return z, khai_khao_sat(rng, z, nam, dt)


def q2_nang_luc(rng, n, dt, dich=0.0, trang=0.0):
    nam = nam_hoc(rng, n)
    kho = -1.2 + 4.0 * dt.sau_dau + rng.normal(0, 0.4, dt.U)
    k = rng.random((n, dt.U)) < sig(1.7 * (nang_luc(rng, n, nam)[:, dt.mang] + dich - kho))
    z = lo_cho(rng, k & co_nen(rng, n, trang), dt)
    return z, khai_khao_sat(rng, z, nam, dt)


def q3_do_thi_sai(rng, n, dt):
    nam = nam_hoc(rng, n)
    can = [set(c.tolist()) for c in _cum_can(dt)]
    ti_le = rng.uniform(0.10, 0.30)
    for u in range(dt.U):
        for c in list(can[u]):
            if rng.random() < ti_le:
                can[u].discard(c)
                if rng.random() < 0.5:
                    can[c].add(u)
    z = lo_cho(rng, cum_theo_do_thi(rng, nang_luc(rng, n, nam), dt, [np.array(sorted(c), int) for c in can]), dt)
    return z, khai_khao_sat(rng, z, nam, dt)


def q4_khai_sai(rng, n, dt):
    nam = nam_hoc(rng, n)
    a = nang_luc(rng, n, nam)
    if rng.random() < 0.5:
        k = cum_theo_do_thi(rng, a, dt)
    else:
        k = rng.random((n, dt.U)) < sig(1.7 * (a[:, dt.mang] - (-1.2 + 4.0 * dt.sau_dau)))
    z = lo_cho(rng, k, dt)
    qua = np.clip(rng.uniform(0.15, 0.55) + 0.05 * (nam - 1), 0, 0.8)[:, None]
    thieu = rng.uniform(0.3, 0.7)
    return z, khai_khao_sat(rng, z, nam, dt, khai_qua=qua, khai_thieu=thieu, bo_qua=rng.uniform(0.2, 0.5))


def q6_nguoi_moi(rng, n, dt):
    nam = np.where(rng.random(n) < 0.9, 1, 2)
    a = nang_luc(rng, n, nam) - 0.8
    z = lo_cho(rng, cum_theo_do_thi(rng, a, dt) & (rng.random(n) >= rng.uniform(0.6, 0.9))[:, None], dt)
    return z, khai_khao_sat(rng, z, nam, dt)


def tra_loi(rng, nam, doan, truot):
    return np.where(nam, rng.random(nam.shape) >= truot, rng.random(nam.shape) < doan)


def them_bang_chung(rng, z, khai: Khai, dt: DoThi, so_cau=None, co_hoc=0.4) -> QuanThe:
    n = len(z)
    q = QuanThe(z.copy(), khai, np.zeros(n, int))
    duong = np.stack([dt.duong(m) for m in MUC_TIEU])
    doan_tl, truot_tl = rng.uniform(0.10, 0.35), rng.uniform(0.03, 0.20)
    doan_ma, truot_ma = rng.uniform(0.0, 0.08), rng.uniform(0.05, 0.30)
    for i in range(n):
        if rng.random() < co_hoc:
            tren = np.where(duong[khai.muc_tieu[i]])[0]
            bat = rng.integers(0, max(1, len(tren) // 2))
            for l in tren[bat:bat + rng.integers(1, 26)]:
                dung = rng.random() < (0.9 if q.nam_bai[i, l] else 0.45)
                (q.hoc_dung if dung else q.hoc_sai)[i, l] += 1
                q.nam_bai[i, l] = q.nam_bai[i, l] or rng.random() < (0.9 if dung else 0.6)
        k = rng.choice([0, 1, 2, 3, 4, 6, 8]) if so_cau is None else so_cau
        ung = np.where(duong[khai.muc_tieu[i]])[0] if rng.random() < 0.8 else np.arange(dt.L)
        for l in rng.choice(ung, k, replace=False):
            la_ma = rng.random() < 0.3
            dung = tra_loi(rng, q.nam_bai[i, l], doan_ma if la_ma else doan_tl, truot_ma if la_ma else truot_tl)
            dich = (q.ma_dung if dung else q.ma_sai) if la_ma else (q.tl_dung if dung else q.tl_sai)
            dich[i, l] += 1
    return q


def sinh(ham, hat: int, so_nhom: int, moi_nhom: int, dt: DoThi, **kw) -> QuanThe:
    ds = []
    for g in range(so_nhom):
        rng = np.random.default_rng([hat, g])
        z, khai, *rieng = ham(rng, moi_nhom, dt)
        q = them_bang_chung(rng, z, khai, dt, **kw)
        if rieng:
            q.doan, q.truot = np.asarray(rieng[0]["doan"], float), np.asarray(rieng[0]["truot"], float)
        ds.append(q)
    return ghep(ds)
