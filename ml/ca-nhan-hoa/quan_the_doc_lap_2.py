from __future__ import annotations

import re

import numpy as np

from do_thi import MOC, DoThi
from nguoi_hoc_gia import MUC_TIEU, Khai, khai_khao_sat, sig

GAN_NHU_KHONG = 0.003
VUNG = {
    "python": ("PY", "EX"), "so-lieu": ("NP", "PD", "VZ", "RD", "TH"), "he-thong": ("SY", "CT", "RC", "GU"),
    "ly-thuyet-db": ("F", "M", "C", "D", "A"), "sql": ("S", "B"), "ben-trong-db": ("I", "Q", "T", "P", "O", "Z"),
    "db-nang-cao": ("AD", "USTH"), "hoc-may": ("ML",),
}


def _logit(p):
    p = np.clip(p, 1e-4, 1 - 1e-4)
    return np.log(p / (1 - p))


def _dau_ma(dt: DoThi) -> np.ndarray:
    return np.array([re.match(r"[A-Z]+", m).group() for m in dt.ma])


def _doc_bang(bang: dict, dau: np.ndarray) -> np.ndarray:
    ra = np.full(len(dau), _logit(GAN_NHU_KHONG))
    for ma, moc in bang.items():
        o = np.flatnonzero(dau == ma)
        ra[o] = np.interp(np.linspace(0, 1, len(o)), np.linspace(0, 1, len(moc)), _logit(np.array(moc, float)))
    return ra


def _nen_logit(rng, bang: list[dict], loai, dt, dau, lech_kieu, lech_bai) -> np.ndarray:
    B = np.stack([_doc_bang(b, dau) for b in bang])
    ten = list(dict.fromkeys(dau))
    nhom = np.array([ten.index(d) for d in dau])
    B = B + rng.normal(0, lech_kieu, (len(bang), len(ten)))[:, nhom]
    B = B + rng.normal(0, lech_bai, dt.L)
    return B[loai]


def _rieng_theo_vung(rng, n, dau, sd) -> np.ndarray:
    z = np.zeros((n, len(dau)))
    for ma in VUNG.values():
        z[:, np.isin(dau, ma)] = rng.normal(0, sd, n)[:, None]
    return z


def _boc(rng, x, dt: DoThi, can_nen) -> np.ndarray:
    z = rng.random(x.shape) < sig(x)
    co = (z.astype(np.float32) @ dt.bao.T + 2) / (dt.bao.sum(1) + 2)
    return z & (rng.random(x.shape) < co ** can_nen[:, None])


def _khai(rng, nam_bai, nam, dt, loai, qua, thieu, bo_qua, tich_het, thich_du_lieu) -> Khai:
    n = len(nam_bai)
    moc = [dt.so(m) for m in MOC.values()]
    gan = np.stack([nam_bai[:, dt.bao[m].astype(bool)].mean(1) for m in moc], 1)
    khai_qua = qua[loai, :, 0] + (qua[loai, :, 1] - qua[loai, :, 0]) * gan
    tu_tin = rng.normal(0, rng.uniform(0.4, 0.8), n)[:, None]
    khai = khai_khao_sat(rng, nam_bai, nam, dt, khai_qua=sig(_logit(khai_qua) + tu_tin),
                         khai_thieu=sig(_logit(thieu[loai]) - tu_tin), bo_qua=bo_qua[loai])
    khai.moc |= (rng.random(n) < tich_het)[:, None] & khai.da_hoi[:, None]
    du_lieu, nhieu_mang = MUC_TIEU.index("du-lieu"), MUC_TIEU.index("nhieu-mang")
    khai.muc_tieu = np.where(rng.random(n) < thich_du_lieu[loai], du_lieu, nhieu_mang)
    return khai


def _u(rng, *khoang) -> np.ndarray:
    k = np.array(khoang, float)
    return rng.uniform(k[..., 0], k[..., 1])


KIEU_Q7 = ("hoc-python", "hoc-c", "hoc-lo-mo", "tin-pho-thong", "nganh-khac")
BANG_Q7 = [
    {"PY": (.70, .88, .80, .66, .50), "NP": (.07, .03, .01), "PD": (.04, .01, .004), "VZ": (.06, .01, .005),
     "SY": (.05, .02, .01), "EX": (.05, .02), "F": (.14, .10), "M": (.50, .25, .12), "C": (.08, .03), "S": (.02, .005),
     "ML": (.12, .04, .02)},
    {"PY": (.35, .60, .38, .48, .28), "NP": (.03, .01, .005), "PD": (.01, .005), "VZ": (.02, .005),
     "SY": (.05, .02, .01), "EX": (.02, .01), "F": (.14, .10), "M": (.50, .25, .15), "C": (.07, .03), "S": (.02, .005),
     "ML": (.10, .03, .02)},
    {"PY": (.45, .60, .38, .20, .09), "NP": (.015, .005), "PD": (.01, .004), "VZ": (.01, .004), "SY": (.02, .01),
     "F": (.09, .06), "M": (.30, .12, .05), "C": (.04, .02), "S": (.01, .004), "ML": (.05, .02, .01)},
    {"PY": (.82, .95, .93, .92, .80), "NP": (.20, .08, .03), "PD": (.10, .03, .01), "VZ": (.12, .03, .01),
     "SY": (.25, .12, .06), "CT": (.06, .02), "EX": (.18, .06), "F": (.40, .30), "M": (.65, .45, .40),
     "C": (.25, .12), "S": (.15, .04, .01), "ML": (.18, .06, .03)},
    {"PY": (.28, .34, .17, .09, .04), "NP": (.015, .005), "PD": (.008, .004), "VZ": (.01, .004), "SY": (.01, .005),
     "F": (.08, .05), "M": (.38, .15, .06), "C": (.04, .02), "S": (.008, .004), "ML": (.08, .03, .01)},
]


def _q7(rng, n, dt: DoThi):
    dau = _dau_ma(dt)
    khac, pho_thong, lo_mo = _u(rng, (.28, .45), (.04, .11), (.28, .42))
    py = np.clip(rng.beta(.9, .7), .10, .92)
    con = 1 - khac - pho_thong
    p = np.array([con * (1 - lo_mo) * py, con * (1 - lo_mo) * (1 - py), con * lo_mo, pho_thong, khac])
    loai = rng.choice(5, n, p=p / p.sum())

    x = _nen_logit(rng, BANG_Q7, loai, dt, dau, lech_kieu=.25, lech_bai=np.where(dau == "PY", rng.uniform(.3, .6), .2))
    cham = rng.normal(0, 1, n)
    x += np.where(dau == "PY", rng.uniform(.7, 1.1), rng.uniform(.25, .5)) * cham[:, None]
    x += _rieng_theo_vung(rng, n, dau, rng.uniform(.3, .6))
    toan = .35 * cham + np.sqrt(1 - .35 ** 2) * rng.normal(0, 1, n)
    x += toan[:, None] * (rng.uniform(.10, .30) * (dau == "NP") + rng.uniform(.25, .50) * (dau == "ML")
                          + rng.uniform(.40, .70) * (dau == "M"))
    vi_tri = np.where(dau == "PY", np.cumsum(dau == "PY"), 0)
    dau_ho, dai = rng.integers(4, 17, n), rng.integers(2, 6, n)
    ho = (rng.random(n) < rng.uniform(.2, .4))[:, None] & (vi_tri >= dau_ho[:, None]) & (vi_tri < (dau_ho + dai)[:, None])
    x -= rng.uniform(1.2, 2.2) * ho
    to_mo = rng.random(n) < rng.uniform(.03, .08) + .05 * (loai == 3)
    for ma, them in (("NP", 2.2), ("PD", 2.0), ("VZ", 1.8), ("ML", 2.0)):
        o = np.flatnonzero(dau == ma)
        x[:, o] += to_mo[:, None] * them * np.linspace(1, .1, len(o))
    can_nen = _u(rng, (.6, 1.0), (.5, .9), (.3, .6), (.4, .8), (.4, .8))[loai]
    nam_bai = _boc(rng, x, dt, can_nen)

    qua = _u(rng,
             [[(.05, .15), (.30, .55)], [(.005, .02), (.05, .15)], [(.005, .02), (.04, .12)], [(.002, .01), (.02, .06)]],
             [[(.25, .45), (.55, .80)], [(.003, .01), (.03, .10)], [(.003, .01), (.02, .08)], [(.002, .01), (.02, .06)]],
             [[(.18, .35), (.45, .70)], [(.01, .04), (.05, .15)], [(.005, .03), (.05, .12)], [(.005, .02), (.03, .08)]],
             [[(.10, .20), (.40, .65)], [(.02, .06), (.15, .35)], [(.02, .05), (.10, .25)], [(.02, .06), (.12, .30)]],
             [[(.03, .08), (.12, .28)], [(.003, .01), (.02, .06)], [(.003, .01), (.02, .06)], [(.003, .01), (.02, .06)]])
    thieu = _u(rng,
               [(.08, .20), (.20, .45), (.20, .45), (.20, .45)],
               [(.06, .15), (.20, .45), (.20, .45), (.20, .45)],
               [(.10, .25), (.30, .55), (.30, .55), (.30, .55)],
               [(.01, .06), (.10, .30), (.10, .30), (.15, .35)],
               [(.30, .55), (.40, .65), (.40, .65), (.40, .65)])
    bo_qua = _u(rng, (.05, .15), (.05, .15), (.10, .25), (.15, .35), (.12, .30))
    thich = _u(rng, (.35, .55), (.30, .50), (.35, .55), (.20, .40), (.50, .70))
    nam = np.ones(n, int)
    khai = _khai(rng, nam_bai, nam, dt, loai, qua, thieu, bo_qua, rng.uniform(.005, .02), thich)
    return nam_bai, khai, loai


KIEU_Q8 = ("hoc-csdl", "chi-excel", "theo-notebook", "tin-manh", "phong-thi-nghiem")
BANG_Q8 = [
    {"PY": (.55, .70, .56, .46, .32), "NP": (.07, .03, .01), "PD": (.10, .03, .01), "VZ": (.08, .02, .01),
     "SY": (.10, .05, .02), "CT": (.03, .01), "EX": (.04, .02), "F": (.92, .88), "M": (.70, .50, .32),
     "C": (.88, .72), "S": (.93, .82, .58, .32), "D": (.72, .48, .32), "A": (.38, .15), "B": (.32, .10),
     "I": (.45, .20), "Q": (.18, .06), "T": (.38, .15), "P": (.10, .03), "O": (.10, .03), "Z": (.15, .10),
     "AD": (.05, .02, .01), "USTH": (.03, .01), "ML": (.10, .04, .02)},
    {"PY": (.22, .26, .12, .06, .03), "NP": (.02, .008, .004), "PD": (.05, .015, .005), "VZ": (.05, .02, .008),
     "SY": (.015, .005), "F": (.32, .22), "M": (.28, .12, .05), "C": (.18, .06), "S": (.05, .02, .005),
     "D": (.05, .01), "ML": (.06, .02, .01)},
    {"PY": (.72, .68, .60, .42, .28), "NP": (.42, .20, .08), "PD": (.80, .64, .36, .14, .06), "VZ": (.68, .38, .16, .06),
     "SY": (.05, .03, .03), "EX": (.08, .03), "RD": (.05, .02), "TH": (.03, .01), "F": (.22, .15), "M": (.38, .18, .08),
     "C": (.12, .05), "S": (.09, .03, .01), "D": (.02, .01), "ML": (.32, .16, .08)},
    {"PY": (.94, .97, .95, .93, .88), "NP": (.68, .45, .25), "PD": (.55, .32, .14, .07), "VZ": (.52, .24, .10),
     "SY": (.62, .45, .30), "CT": (.48, .26, .15), "GU": (.14, .05), "EX": (.45, .20), "RC": (.15,), "RD": (.15, .06),
     "TH": (.06, .02), "F": (.92, .90), "M": (.82, .66, .62), "C": (.85, .70), "S": (.92, .78, .60, .36),
     "D": (.66, .46, .30), "A": (.42, .20), "B": (.50, .22), "I": (.58, .32), "Q": (.30, .12), "T": (.52, .26),
     "P": (.24, .08), "O": (.18, .07), "Z": (.35, .25), "AD": (.14, .06, .03), "USTH": (.05, .02), "ML": (.46, .28, .16)},
    {"PY": (.72, .78, .66, .54, .42), "NP": (.76, .54, .28), "PD": (.30, .12, .04), "VZ": (.72, .44, .18),
     "SY": (.10, .05, .03), "EX": (.12, .06), "RD": (.22, .10), "F": (.10, .07), "M": (.50, .25, .15), "C": (.05, .02),
     "S": (.015, .005), "ML": (.36, .18, .08)},
]


def _q8(rng, n, dt: DoThi):
    dau = _dau_ma(dt)
    p = rng.dirichlet([9, 9, 9, 5, 5])
    loai = rng.choice(5, n, p=p)
    p_nam = rng.dirichlet([6, 10, 5], 5) * np.array([[.6, 1.2, 1.3], [1.2, 1, .8], [1, 1, 1], [.8, 1.1, 1.1], [1, 1, 1]])
    p_nam /= p_nam.sum(1, keepdims=True)
    nam = 2 + (rng.random(n)[:, None] > np.cumsum(p_nam[loai], 1)[:, :2]).sum(1)

    x = _nen_logit(rng, BANG_Q8, loai, dt, dau, lech_kieu=.3, lech_bai=rng.uniform(.25, .5))
    kha = rng.normal(0, 1, n)
    x += rng.uniform(.35, .65) * kha[:, None]
    x += _rieng_theo_vung(rng, n, dau, rng.uniform(.6, 1.0))
    toan = .3 * kha + np.sqrt(1 - .3 ** 2) * rng.normal(0, 1, n)
    x += toan[:, None] * (rng.uniform(.1, .3) * (dau == "NP") + rng.uniform(.3, .6) * (dau == "ML")
                          + rng.uniform(.3, .5) * (dau == "M"))
    quen = rng.uniform(.10, .35) * (nam - 2) * np.isin(loai, (0, 1))
    x -= quen[:, None] * (dau == "PY")
    cu = (np.maximum(nam - 3, 0) * (loai == 0))[:, None]
    x -= rng.uniform(.2, .5) * cu * np.isin(dau, ("D", "A", "I", "Q", "T", "P")) + rng.uniform(0, .25) * cu * (dau == "S")
    hoc_them = rng.random(n) < rng.uniform(.10, .25)
    khoa_nao = rng.choice(4, n, p=[.20, .35, .30, .15])
    for i, ma in enumerate((("NP",), ("PD", "VZ"), ("F", "C", "S"), ("ML",))):
        for m in ma:
            o = np.flatnonzero(dau == m)
            x[:, o] += (hoc_them & (khoa_nao == i))[:, None] * rng.uniform(1.5, 2.5) * np.linspace(1, .2, len(o))
    can_nen = _u(rng, (.4, .8), (.5, .9), (.15, .4), (.3, .6), (.3, .6))[loai]
    nam_bai = _boc(rng, x, dt, can_nen)

    qua = _u(rng,
             [[(.10, .25), (.35, .60)], [(.01, .04), (.08, .20)], [(.02, .05), (.10, .25)], [(.25, .45), (.55, .80)]],
             [[(.02, .06), (.12, .28)], [(.005, .02), (.04, .10)], [(.02, .06), (.08, .20)], [(.05, .15), (.15, .35)]],
             [[(.15, .30), (.40, .65)], [(.15, .30), (.40, .65)], [(.35, .55), (.65, .85)], [(.02, .06), (.08, .20)]],
             [[(.10, .20), (.25, .45)], [(.03, .08), (.12, .28)], [(.03, .08), (.10, .25)], [(.05, .12), (.25, .45)]],
             [[(.08, .20), (.30, .50)], [(.15, .30), (.40, .65)], [(.03, .08), (.15, .30)], [(.003, .01), (.03, .08)]])
    thieu = _u(rng,
               [(.10, .25), (.25, .45), (.20, .40), (.03, .10)],
               [(.30, .55), (.40, .60), (.30, .55), (.25, .50)],
               [(.10, .25), (.10, .25), (.02, .08), (.25, .50)],
               [(.01, .04), (.15, .35), (.20, .40), (.05, .15)],
               [(.12, .30), (.06, .18), (.20, .40), (.30, .60)])
    bo_qua = _u(rng, (.08, .20), (.04, .14), (.08, .22), (.20, .40), (.08, .20))
    thich = _u(rng, (.55, .75), (.70, .90), (.65, .85), (.30, .50), (.50, .70))
    khai = _khai(rng, nam_bai, nam, dt, loai, qua, thieu, bo_qua, rng.uniform(.01, .03), thich)
    return nam_bai, khai, loai


def q7_sau_ky_mot(rng, n, dt: DoThi) -> tuple[np.ndarray, Khai]:
    return _q7(rng, n, dt)[:2]


def q8_nhieu_nganh(rng, n, dt: DoThi) -> tuple[np.ndarray, Khai]:
    return _q8(rng, n, dt)[:2]
