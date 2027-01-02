from __future__ import annotations

import re
from functools import lru_cache

import numpy as np

from do_thi import DoThi
from nguoi_hoc_gia import MUC_TIEU, TEN_MOC, Khai, sig

NGUON = {
    "thpt": "PY01:.6 PY04:.5 PY05:.6 PY06:.4 PY09:.5 PY14:.45 PY15:.35 PY10:.35 PY07:.2 PY08:.1 PY16:.3 F01:.2 M01:.2",
    "lt_python": "PY01:.97 PY02:.35 PY03:.55 PY04:.93 PY05:.92 PY06:.87 PY07:.8 PY08:.6 PY09:.9 PY10:.84 PY11:.5 PY12:.7 "
                 "PY13:.55 PY14:.85 PY15:.8 PY16:.78 PY17:.3 PY18:.42 SY13:.4 SY11:.28 SY15:.33 SY02:.15 SY01:.1 EX07:.12 "
                 "F01:.3",
    "lt_c": "PY01:.75 PY04:.68 PY05:.72 PY09:.72 PY06:.5 PY15:.6 PY14:.48 PY16:.5 PY10:.33 PY07:.28 PY08:.16 PY02:.12 "
            "PY03:.12 PY11:.1 PY12:.09 PY13:.09 PY17:.12 PY18:.08 SY13:.25 SY15:.14 SY16:.12 NP06:.1 NP09:.1",
    "oop": "SY05:.62 SY06:.38 SY10:.48 SY07:.58 SY09:.42 SY08:.14 PY16:.5 PY18:.33 PY17:.14 SY11:.15 SY12:.15 A02:.22",
    "ctdl": "PY10:.45 PY15:.5 PY16:.55 PY12:.38 PY13:.33 M06:.38 M05:.33 I04:.18 I05:.18 RD03:.14 AD27:.05 AD29:.05 "
            "AD74:.04",
    "roi_rac": "M01:.65 M02:.5 M03:.52 M04:.52 M06:.42 M05:.42 PY13:.1 C03:.1",
    "xstk": "ML02:.22 NP16:.22 VZ06:.28 VZ07:.22 SY02:.12 M06:.33 ML14:.09 VZ13:.1 RD05:.1",
    "py_nang_cao": "PY10-PY16:.7 PY17:.45 PY18:.6 SY25:.62 SY05:.75 SY06:.55 SY07:.65 SY08:.4 SY09:.45 SY10:.55 SY26:.5 "
                   "SY11:.6 SY12:.48 NP01-NP04:.33 SY13:.58 SY14:.33 SY15:.6 SY16:.35 SY17:.22 SY18:.33 SY27:.38 SY19:.33 "
                   "SY20:.28 SY21:.42 SY28:.33 SY04:.35 CT01:.4 CT02:.28 CT07:.33 CT08:.23 CT15:.23 RC01:.14 CT09:.38 "
                   "CT10:.38 CT11:.28 CT12:.24 CT13:.18 CT14:.18 EX04-EX07:.13 GU01-GU06:.48 GU07-GU10:.38 GU11:.23 "
                   "GU12:.28",
    "csdl": "F01:.7 C01:.7 F02:.52 M01:.52 M03:.38 C02:.74 D01:.68 D02:.58 D03:.42 USTH06:.38 USTH01:.28 C03:.58 C04:.33 "
            "USTH02:.33 S01:.38 S02:.68 S03:.63 S04:.82 S05:.52 S06:.62 S07:.58 S08:.6 S09:.33 S10:.4 S11:.2 S12:.58 "
            "USTH03:.38 USTH04:.33 M02:.35 Z01:.24 Z02:.18 D04:.38 D05:.48 D06:.23 USTH05:.33 USTH08:.13 USTH09:.1 "
            "USTH10:.1 USTH11:.13 D08:.14 D09:.1 S13:.28 S14:.18 S15:.18 USTH07:.12 S18:.1 S17:.05 S16:.04 D07:.05 T01:.28 "
            "T02:.11 T03:.11 I04:.1 A05:.1 Z03:.07 AD01:.1 AD03:.08 AD04:.1 AD05:.07 AD06:.05 AD59:.02 AD60:.04",
    "csdl_sau": "S13-S15:.48 I01-I02:.33 I04:.38 I05:.23 I03:.18 I06:.1 Q01:.33 Q02:.28 Q03:.18 Q04:.23 T01:.6 T02:.43 "
                "T03:.43 T04:.28 T05:.18 T06:.28 T07:.07 P01:.33 P02:.28 P03-P07:.12 B01:.36 B03:.33 AD23-AD25:.1 AD27:.13 "
                "AD38-AD40:.1 AD43:.09 AD46:.09 AD72:.09 AD85:.09 AD10:.09",
    "hdh": "CT01:.6 CT02:.28 CT03:.53 CT04:.6 CT05:.43 CT06:.55 CT09:.43 CT12:.28 CT07:.1 CT08:.07 CT14:.1 CT15:.1 "
           "RC01:.23 EX04:.23 EX05:.06 SY18:.23 SY17:.1 I01:.18 T04:.13",
    "ml_truong": "ML01:.58 NP01-NP04:.53 NP06-NP11:.42 PD02:.38 PD12:.28 VZ02:.28 VZ05:.28 ML02:.52 ML03:.48 ML04:.58 "
                 "ML05:.48 ML06:.38 ML07:.33 RD04:.28 ML08:.38 NP12:.38 NP13:.33 NP14:.33 NP15:.2 NP18:.22 NP22:.24 "
                 "NP20:.12 NP21:.2 ML13:.43 ML14:.48 ML17:.48 ML18:.33 ML09:.43 ML10:.28 ML11:.1 ML15:.48 ML16:.33 "
                 "ML12:.48 ML26:.33 ML27:.28 ML23:.38 ML24:.13 ML25:.23 ML19:.33 ML20:.38 ML21:.23 ML22:.13 ML28:.18 "
                 "B04:.28 AD70:.13 AD71:.08",
    "sql_tu_hoc": "F01:.6 F02:.42 S04:.92 S06:.78 S05:.62 S07:.78 S08:.73 C02:.28 S09:.52 USTH04:.28 S12:.45 S02:.42 "
                  "S03:.38 S10:.48 S11:.23 S17:.45 S13:.2 S16:.13 Z02:.22 USTH11:.18 AD01:.1 AD10:.1 PD29:.1",
    "da_python": "PY01:.9 PY03:.72 PY02:.42 PY04-PY06:.8 PY09:.75 PY10:.75 PY12:.62 PY14:.7 PY16:.62 PY08:.4 PY07:.6 "
                 "NP01:.72 NP02:.7 NP03:.5 NP05:.55 NP06:.52 NP07:.62 NP04:.62 NP08:.42 NP09:.48 NP10:.52 NP11:.38 "
                 "NP12:.36 NP13:.46 NP14:.46 NP15:.28 NP16:.25 PD01:.58 PD02:.75 PD03:.58 PD05:.68 PD06:.53 PD12:.48 "
                 "PD08:.57 PD07:.27 PD10:.43 PD09:.32 PD11:.52 PD14:.52 PD16:.38 PD18:.33 PD04:.2 NP17:.24 NP21:.2 "
                 "NP19:.12 NP18:.14 PD13:.28 VZ02:.57 VZ01:.46 VZ03:.48 VZ04:.53 VZ05:.53 VZ06:.43 VZ07:.32 VZ08:.32 "
                 "VZ09:.36 VZ15:.38 VZ16:.24 VZ17:.27 VZ12:.27 PD21:.27 PD20:.27 PD25:.3 PD22:.16 PD19:.16 PD31:.3 VZ10:.2 "
                 "VZ11:.15 VZ14:.2 VZ18:.14 PD15:.1 PD17:.12 PD24:.12 PD26:.14 VZ24:.14 VZ20:.12 VZ19:.1 VZ21:.05 VZ23:.06 "
                 "PD27:.07 PD28:.05 TH01:.22 TH02:.2 TH03:.14 TH04:.14 PD30:.1 PD32:.1 VZ26:.08",
    "excel_bi": "F01:.5 VZ01:.24 VZ04:.18 VZ03:.12 VZ24:.18 PD20:.09 PD14:.07 PD16:.06 PD11:.08 B03:.18 VZ09:.08",
    "do_an": "SY04:.58 PY02:.5 PY12:.48 PY18:.35 SY11:.33 SY12:.23 S12:.38 S18:.28 A04:.33 A05:.23 A01:.18 SY21:.18 "
             "SY03:.12 CT07:.08 S02:.35 S03:.3",
}

KY = {"lt_python": 0.4, "lt_c": 0.4, "roi_rac": 1, "xstk": 2, "oop": 2, "ctdl": 2, "csdl": 2.6, "hdh": 3, "py_nang_cao": 3,
      "ml_truong": 4, "csdl_sau": 4.6}
THANG_MOI_KY = 5.5

CAM_GIAC = {
    "ham-vong-lap": ("PY14", "PY14", "PY15", "PY16", "PY16", "PY18"),
    "numpy": ("NP01", "NP04", "NP09", "NP10", "NP14", "NP16"),
    "pandas": ("PD02", "PD05", "PD06", "PD12", "PD14", "PD14"),
    "sql-group-by": ("S04", "S06", "S07", "S07", "S07", "S08"),
}


def _logit(p):
    return np.log(p / (1 - p))


@lru_cache(maxsize=4)
def _phu(ma: tuple[str, ...]):
    so = {m: i for i, m in enumerate(ma)}
    ra, cao = {}, np.zeros(len(ma))
    for ten, chu in NGUON.items():
        muc: dict[int, float] = {}
        for o in chu.split():
            khoang, p = o.split(":")
            dau, _, cuoi = khoang.partition("-")
            tien, a = re.fullmatch(r"([A-Z]+)(\d+)", dau).groups()
            b = int(re.fullmatch(r"[A-Z]+(\d+)", cuoi).group(1)) if cuoi else int(a)
            for k in range(int(a), b + 1):
                l = so[f"{tien}{k:0{len(a)}d}"]
                if l in muc:
                    raise ValueError(f"{ten}: {ma[l]} khai hai lần")
                muc[l] = float(p)
        idx = np.array(list(muc))
        p = np.array(list(muc.values()))
        ra[ten] = (idx, p, (np.arange(len(idx)) + 1) / len(idx))
        cao[idx] = np.maximum(cao[idx], p)
    return ra, cao


def _hoc_roi_quen(rng, n, dt: DoThi, lay: dict, a, hop, nho):
    phu, cao = _phu(tuple(dt.ma))
    mang = dt.mang[dt.cum]
    cum = rng.normal(0, rng.uniform(0.5, 1.1), (n, dt.U))
    tau = rng.uniform(9, 18) * (0.4 + 1.8 * cao**2)
    san = 0.05 + 0.75 * cao**2
    nam = np.zeros((n, dt.L), bool)
    tung = np.zeros((n, dt.L), bool)
    for ten, (co, phan, thang) in lay.items():
        idx, p, vi_tri = phu[ten]
        chat = rng.normal(0, 0.35) + rng.normal(0, 0.45, n)
        x = _logit(p) + (a + chat)[:, None] + hop[:, mang[idx]] + cum[:, dt.cum[idx]]
        duoc = co[:, None] & (vi_tri <= phan[:, None]) & (rng.random(x.shape) < sig(x))
        con = san[idx] + (1 - san[idx]) * np.exp(-thang[:, None] / (tau[idx] * nho[:, None]))
        tung[:, idx] |= duoc
        nam[:, idx] |= duoc & (rng.random(x.shape) < con)
    phat, nhac = rng.uniform(0.15, 0.55), rng.uniform(0.3, 0.7)
    xuoi = np.argsort(dt.bao.sum(1), kind="stable")
    for l in xuoi:
        if dt.can[l]:
            thieu = 1 - nam[:, dt.can[l]].mean(1)
            nam[:, l] &= rng.random(n) >= phat * thieu
    for l in xuoi[::-1]:
        for c in dt.can[l]:
            nam[:, c] |= nam[:, l] & tung[:, c] & (rng.random(n) < nhac)
    nam |= (rng.random(nam.shape) < rng.uniform(0, 0.012)) & (rng.random(n) < 0.5)[:, None]
    return nam, tung | nam


def _mon_o_truong(rng, n, ky, xac_suat: dict, lech_rieng) -> dict:
    lay = {}
    for ten, p in xac_suat.items():
        bat_dau = KY[ten] + rng.normal(0, 0.4) + rng.normal(0, lech_rieng, n)
        qua = ky - np.maximum(bat_dau, 0)
        lay[ten] = ((rng.random(n) < p) & (qua > 0.05), np.clip(qua, 0, 1), np.maximum(qua - 1, 0) * THANG_MOI_KY)
    return lay


def _tu_hoc(rng, n, p, tb_xong, thang_tb):
    k = rng.uniform(1.5, 3.5)
    return rng.random(n) < p, rng.beta(k * tb_xong, k * (1 - tb_xong), n), rng.exponential(thang_tb, n)


def _tu_khai(rng, nam, tung, dt: DoThi, tu_tin, da_lap_trinh, qua_loa, nam_hoc, muc_tieu, bo_qua) -> Khai:
    n = len(nam)
    w = rng.uniform(0.25, 0.65)
    nen, doc = rng.uniform(2.3, 4.0), rng.uniform(4.0, 7.0)
    moc = np.zeros((n, len(TEN_MOC)), bool)
    for j, ten in enumerate(TEN_MOC):
        i = [dt.so(m) for m in CAM_GIAC[ten]]
        cg = (1 - w) * nam[:, i].mean(1) + w * tung[:, i].mean(1)
        if ten == "ham-vong-lap":
            cg = np.maximum(cg, 0.45 * da_lap_trinh)
        moc[:, j] = rng.random(n) < sig(-nen + doc * cg + tu_tin + rng.normal(0, 0.3))
    bo_trong = qua_loa & (rng.random(n) < 0.5)
    tick_het = qua_loa & ~bo_trong & (rng.random(n) < 0.2)
    moc = (moc & ~bo_trong[:, None]) | tick_het[:, None]
    da_hoi = rng.random(n) >= np.clip(bo_qua + 0.15 * qua_loa, 0, 0.9)
    return Khai(da_hoi, np.where(da_hoi, nam_hoc, 0).astype(int), moc & da_hoi[:, None], muc_tieu.astype(int))


def _cach_tra_loi(rng, nam, dt: DoThi, qua_loa, ti_le_chay_thu) -> dict:
    n = len(nam)
    nen = [dt.so(f"PY{k:02d}") for k in range(4, 17)]
    doc_ma = nam[:, nen].mean(1)
    doan = rng.uniform(0.02, 0.10) + rng.uniform(0.10, 0.35) * doc_ma + rng.normal(0, 0.03, n)
    truot = rng.uniform(0.05, 0.18) + rng.uniform(0.0, 0.15) * (1 - doc_ma) + rng.beta(1.5, 20, n)
    truot = np.where(qua_loa, rng.uniform(0.3, 0.6, n), truot)
    chay = (rng.random(n) < ti_le_chay_thu) & ~qua_loa
    doan = np.where(chay, rng.uniform(0.5, 0.9, n), doan)
    truot = np.where(chay, rng.uniform(0.01, 0.08, n), truot)
    return {"doan": np.clip(doan, 0.01, 0.95), "truot": np.clip(truot, 0.01, 0.7)}


def q11_nam_hai_ba(rng, n, dt: DoThi):
    nam_hoc = np.where(rng.random(n) < rng.uniform(0.35, 0.75), 3, 2)
    ky = 2 * (nam_hoc - 1) + rng.uniform(0.2, 1.9)
    nganh = rng.choice(3, n, p=rng.dirichlet([4, 3, 1.5]))
    cn, kt = nganh == 0, nganh == 1

    a = rng.normal(rng.uniform(-0.3, 0.6), rng.uniform(0.6, 1.1), n)
    ai = rng.beta(1.5, 2.5, n) * rng.uniform(0.3, 1.8)
    truc = rng.normal(0, rng.uniform(0.4, 0.9), n)
    hop = rng.normal(0, 0.35, (n, 6)) + truc[:, None] * np.array([0.8, 1.0, 0.5, -1.0, -0.6, 0.4])

    c_ty_le = rng.uniform(0.2, 0.75)
    bang_c = rng.random(n) < c_ty_le
    p_lt = np.select([cn, kt], [0.97, rng.uniform(0.4, 0.85)], rng.uniform(0.3, 0.8))
    co_lt = rng.random(n) < p_lt
    lay = _mon_o_truong(rng, n, ky, {
        "lt_python": co_lt & ~(bang_c & cn),
        "lt_c": co_lt & bang_c & cn,
        "roi_rac": np.where(cn, 0.85, 0.15),
        "xstk": np.where(cn | kt, 0.9, 0.6),
        "oop": np.where(cn, 0.85, 0.06),
        "ctdl": np.where(cn, 0.85, 0.05),
        "csdl": np.select([cn, kt], [0.9, rng.uniform(0.35, 0.8)], 0.1),
        "hdh": np.where(cn, 0.7, 0.02),
        "py_nang_cao": np.where(cn, rng.uniform(0.0, 0.25), 0.02),
        "ml_truong": np.select([cn, kt], [rng.uniform(0.2, 0.6), 0.12], 0.05),
        "csdl_sau": np.where(cn, 0.15, 0.02),
    }, 0.6)
    loi = rng.choice(4, n, p=rng.dirichlet([3, 3, 2.5, 1.5]))
    xong, thang = rng.uniform(0.3, 0.75), rng.uniform(2.5, 10)
    lay["sql_tu_hoc"] = _tu_hoc(rng, n, np.choose(loi, [0.95, 0.12, 0.92, 0.12]), xong, thang)
    lay["da_python"] = _tu_hoc(rng, n, np.choose(loi, [0.12, 0.95, 0.92, 0.12]), xong * rng.uniform(0.7, 1.1), thang)
    lay["excel_bi"] = _tu_hoc(rng, n, np.where(loi == 3, 0.95, np.where(kt, 0.7, 0.35)), 0.75, thang)
    lay["do_an"] = _tu_hoc(rng, n, np.where(cn, rng.uniform(0.25, 0.6), 0.05), 0.7, thang)
    nho = np.exp(rng.normal(rng.uniform(-0.5, 0.35), 0.35, n))
    z, tung = _hoc_roi_quen(rng, n, dt, lay, a - ai, hop, nho)

    tu_tin = rng.normal(rng.uniform(-0.5, 0.8), rng.uniform(0.5, 1.0), n) + 0.5 * ai
    qua_loa = rng.random(n) < rng.uniform(0.02, 0.15)
    muc_tieu = np.where(rng.random(n) < rng.uniform(0.65, 0.95), MUC_TIEU.index("du-lieu"), MUC_TIEU.index("nhieu-mang"))
    da_lt = lay["lt_c"][0] | lay["lt_python"][0]
    khai = _tu_khai(rng, z, tung, dt, tu_tin, da_lt, qua_loa, nam_hoc, muc_tieu, rng.uniform(0.05, 0.35))
    return z, khai, _cach_tra_loi(rng, z, dt, qua_loa, rng.uniform(0, 0.15))


CACH_RU = (([0.78, 0.13, 0.07, 0.02], 0.35), ([0.12, 0.45, 0.35, 0.08], 0.35), ([0.35, 0.30, 0.25, 0.10], 0.30))
LY_DO = ("moi-hoc", "on-mon", "ung-ho-ban", "thuc-tap")


def q12_lop_thu_that(rng, n, dt: DoThi):
    ru = rng.choice(len(CACH_RU), p=[p for _, p in CACH_RU])
    nam_hoc = 1 + rng.choice(4, n, p=rng.dirichlet(14 * np.array(CACH_RU[ru][0]) + 0.2))
    ky = 2 * (nam_hoc - 1) + rng.uniform(0.1, 1.95)
    cn = rng.random(n) < rng.uniform(0.5, 0.98)

    goc = np.array([[5, 2.5, 1, 0.3], [2, 3, 2, 1.2], [1.2, 2, 2, 3], [0.8, 1, 2, 3]])[nam_hoc - 1]
    goc = goc * rng.gamma(3, 1 / 3, 4) * np.array([1, 1, 2.0 if ru == 1 else 0.7, 1])
    goc = goc / goc.sum(1, keepdims=True)
    ly_do = (rng.random(n)[:, None] > goc.cumsum(1)[:, :3]).sum(1)
    moi, ung_ho, thuc_tap = ly_do == 0, ly_do == 2, ly_do == 3

    a = rng.normal(rng.uniform(-0.4, 0.6), rng.uniform(0.6, 1.05), n) - 0.4 * moi + 0.25 * thuc_tap
    ai = rng.beta(1.5, 2.2, n) * rng.uniform(0.3, 1.8)
    hop = rng.normal(0, rng.uniform(0.25, 0.55), (n, 6))

    truong_c = rng.random() < 0.45
    bang_c = np.where(rng.random(n) < 0.08, not truong_c, truong_c)
    co_lt = rng.random(n) < np.where(cn, 0.97, rng.uniform(0.3, 0.9))
    lay = _mon_o_truong(rng, n, ky, {
        "lt_python": co_lt & ~bang_c,
        "lt_c": co_lt & bang_c,
        "roi_rac": np.where(cn, rng.uniform(0.4, 0.95), 0.05),
        "xstk": np.where(cn, 0.85, 0.6),
        "oop": np.where(cn, rng.uniform(0.6, 0.95), 0.03),
        "ctdl": np.where(cn, rng.uniform(0.6, 0.95), 0.03),
        "csdl": np.where(cn, rng.uniform(0.75, 0.97), 0.05),
        "hdh": np.where(cn, rng.uniform(0.5, 0.95), 0.01),
        "py_nang_cao": np.where(cn, rng.uniform(0.6, 0.95) if rng.random() < 0.5 else rng.uniform(0, 0.15), 0.01),
        "ml_truong": np.where(cn, rng.uniform(0.3, 0.85), 0.05),
        "csdl_sau": np.where(cn, rng.uniform(0.05, 0.5), 0.0),
    }, 0.25)
    lay["thpt"] = (rng.random(n) < np.where(nam_hoc <= 2, rng.uniform(0.35, 0.8), 0.1), rng.beta(4, 1.5, n),
                   ky * THANG_MOI_KY + rng.uniform(8, 28, n))
    xong, thang = rng.uniform(0.2, 0.55), rng.uniform(2, 9)
    lon = 0.08 * (nam_hoc - 1)
    lay["sql_tu_hoc"] = _tu_hoc(rng, n, rng.uniform(0.02, 0.15) + lon + 0.3 * thuc_tap, xong, thang)
    lay["da_python"] = _tu_hoc(rng, n, rng.uniform(0.05, 0.25) + lon + 0.25 * thuc_tap, xong, thang)
    lay["excel_bi"] = _tu_hoc(rng, n, 0.12 + lon + 0.2 * thuc_tap, 0.7, thang)
    lay["do_an"] = _tu_hoc(rng, n, np.where(cn, 0.03 + 2.2 * lon, 0.01), 0.7, thang)
    nho = np.exp(rng.normal(rng.uniform(-0.4, 0.4), 0.35, n))
    z, tung = _hoc_roi_quen(rng, n, dt, lay, a - ai, hop, nho)

    tu_tin = rng.normal(rng.uniform(-0.8, 0.5), rng.uniform(0.4, 0.9), n) + 0.4 * ai - 0.3 * moi
    qua_loa = rng.random(n) < rng.uniform(0.01, 0.10) + rng.uniform(0.05, 0.25) * ung_ho
    p_du_lieu = np.select([thuc_tap, moi], [rng.uniform(0.55, 0.9), rng.uniform(0.35, 0.75)], rng.uniform(0.25, 0.65))
    muc_tieu = np.where(rng.random(n) < p_du_lieu, MUC_TIEU.index("du-lieu"), MUC_TIEU.index("nhieu-mang"))
    da_lt = lay["lt_c"][0] | lay["lt_python"][0]
    bo_qua = rng.uniform(0.0, 0.10) if rng.random() < 0.5 else rng.uniform(0.08, 0.30)
    khai = _tu_khai(rng, z, tung, dt, tu_tin, da_lt, qua_loa, nam_hoc, muc_tieu, bo_qua)
    return z, khai, _cach_tra_loi(rng, z, dt, qua_loa, rng.uniform(0, 0.10))
