"""Hai quần thể người học giả lập do một tác giả ĐỘC LẬP với người viết mô hình soạn.

TẤT CẢ SỐ Ở ĐÂY LÀ GIẢ ĐỊNH CỦA TÁC GIẢ, chưa khớp với người thật nào. Chúng đến từ hiểu biết chung về cách sinh viên học lập
trình và từ việc đọc tên từng bài; không có khảo sát, nhật ký hay điểm số nào đứng sau. Đừng trích chúng như số đo.

  · q13_nho_ai_viet_ma    quen nhờ AI viết mã: đã NỘP được nhiều, tự đọc hay tự viết được ít hơn hẳn; vài người vững thật.
  · q14_chuyen_ngon_ngu   đã biết C, Java, Pascal hoặc bảng tính: có ý tưởng, vấp cú pháp, biết những phần không theo thứ tự.

"Nắm một bài" ở đây là tự đọc và tự viết được phần của bài đó mà không cần ai làm hộ.
Mỗi lần gọi là MỘT nhóm người, tham số nhóm rút từ `rng`. Người viết mô hình không đọc tệp này cho tới khi mô hình chốt.
"""
from __future__ import annotations

import re

import numpy as np

from do_thi import DoThi
from nguoi_hoc_gia import TEN_MOC, Khai, khai_khao_sat, nam_hoc, sig

# ---------------------------------------------------------------- Bảng theo bài

# Độ khó đặt theo TÊN BÀI, thang logit: 0 là bài mà một sinh viên trung bình học tử tế thì nửa nắm nửa không.
# Mặc định theo tiền tố, rồi ghi đè từng bài: trong cùng một phần có bài rất dễ nằm cạnh bài rất khó.
KHO_CHUNG = {"PY": -0.4, "NP": 0.1, "PD": 0.6, "VZ": 0.6, "SY": 0.8, "CT": 1.2, "RC": 0.9, "GU": 0.2, "EX": 0.9, "RD": 1.0,
             "TH": 0.4, "F": -1.5, "M": 0.5, "C": 0.5, "S": 0.8, "D": 1.2, "A": 1.4, "B": 1.4, "I": 1.7, "Q": 2.0, "T": 1.8,
             "P": 2.2, "O": 2.4, "Z": 1.6, "AD": 2.8, "USTH": 1.6, "ML": 1.0}
KHO_RIENG = {
    -2.0: "PY01 PY04 PY05 NP01 F01",
    -1.4: "PY06 PY10 NP02 NP04 PD02 GU01 VZ01 F02 S04",
    -0.9: "PY02 PY07 PY09 PY12 PY14 NP05-NP07 NP09 NP10 PD01 PD05 PD06 VZ02 VZ04 VZ05 S06 GU02-GU06 TH01 C01 ML01 SY11",
    -0.4: "PY08 PY13 PY15 PY16 NP03 NP13 NP14 PD09 PD11 PD12 VZ03 VZ09 VZ15 SY01 SY04 SY13 SY15 S01 S02 S05 M01 M03 GU07 GU08"
          " GU10 TH02 TH05 EX03",
    0.1: "PY03 PY11 NP08 NP11 NP12 NP15 NP16 PD03 PD08 PD10 PD14 PD18 VZ06 VZ10 VZ12 VZ14 SY02 SY05 S03 S07 C02 D01 M02 TH03"
         " TH04 TH06 GU09 CT01 CT04 ML02 ML04 ML12 ML14 RD03 EX01 EX07 USTH03",
    0.6: "PY17 PY18 NP17 NP19-NP22 PD04 PD07 PD13 PD16 PD21 PD25 VZ07 VZ08 VZ11 SY03 SY06 SY07 SY12 SY16 SY18 SY21 S08 S12 D02"
         " CT02 CT06 CT07 CT10 ML03 ML05 ML13 ML15 ML17 ML23 USTH04 USTH06",
    1.2: "NP18 NP23 PD15 PD17 PD19 PD20 PD22 PD24 PD26 PD28-PD31 VZ13 VZ18 VZ19 VZ24 SY08-SY10 SY17 SY25 S09-S11 S13 D03 D05 C04"
         " CT03 CT05 CT09 GU11 ML06 ML07 ML09 ML16 ML19 ML20 ML26 T01 I01 I04",
    1.8: "PD23 PD27 PD32 VZ21 VZ23 VZ25 VZ26 VZ28-VZ30 SY14 SY22 SY23 SY26-SY28 CT08 CT11-CT15 GU12 EX05 EX06 S14-S17 D04 D06"
         " ML08 ML10 ML18 ML21 ML24 ML27",
    2.5: "D07 D08 M06 ML11 ML22 ML25 ML28 RD04 T05 T06 Q03 A05",
    3.3: "AD04 AD10 AD11 AD58 AD67-AD70 AD81-AD83 P07 P09 O02 O03",
}

# Mạch môn: người ta gặp kiến thức theo MÔN HỌC và ĐỒ ÁN, không theo cụm của giáo trình.
MACH = ("nen", "numpy", "pandas", "ve", "oop_file", "he_thong", "gui", "sql", "thiet_ke", "loi_db", "db_nc", "ml")
MACH_THEO_TIEN_TO = {"PY": "nen", "NP": "numpy", "PD": "pandas", "VZ": "ve", "SY": "oop_file", "CT": "he_thong", "RC": "he_thong",
                     "GU": "gui", "EX": "oop_file", "RD": "numpy", "TH": "pandas", "F": "sql", "M": "thiet_ke", "C": "sql", "S": "sql",
                     "D": "thiet_ke", "A": "loi_db", "B": "loi_db", "I": "loi_db", "Q": "loi_db", "T": "loi_db", "P": "loi_db",
                     "O": "db_nc", "Z": "sql", "AD": "db_nc", "USTH": "sql", "ML": "ml"}
MACH_RIENG = {"numpy": "EX01 EX02 EX08", "he_thong": "EX04 EX05", "nen": "EX03 EX07 SY01 SY02 SY13", "ve": "RD01",
              "sql": "PD29 SY24"}
MACH_CUA_MOC = {"ham-vong-lap": "nen", "numpy": "numpy", "pandas": "pandas", "sql-group-by": "sql"}


def _mo(chuoi: str) -> list[str]:
    """'PY01 NP05-NP07' -> ['PY01', 'NP05', 'NP06', 'NP07']."""
    ra = []
    for t in chuoi.split():
        dau, _, cuoi = t.partition("-")
        chu, a = re.fullmatch(r"([A-Z]+)(\d+)", dau).groups()
        b = re.fullmatch(r"[A-Z]+(\d+)", cuoi).group(1) if cuoi else a
        ra += [f"{chu}{i:02d}" for i in range(int(a), int(b) + 1)]
    return ra


def _bang(dt: DoThi, chung, rieng: dict) -> np.ndarray:
    """Một giá trị cho mỗi bài: mặc định theo tiền tố (hoặc một số), rồi ghi đè. Mã gõ sai thì ném lỗi, không bỏ qua im lặng."""
    so = {m: i for i, m in enumerate(dt.ma)}
    x = np.array([chung[re.match("[A-Z]+", m).group()] if isinstance(chung, dict) else chung for m in dt.ma], float)
    for gia_tri, chuoi in rieng.items():
        for m in _mo(chuoi):
            x[so[m]] = gia_tri
    return x


def _mach(dt: DoThi) -> np.ndarray:
    so = {t: float(i) for i, t in enumerate(MACH)}
    return _bang(dt, {k: so[v] for k, v in MACH_THEO_TIEN_TO.items()}, {so[k]: v for k, v in MACH_RIENG.items()}).astype(int)


def _rut_theo_do_thi(rng, dt: DoThi, p: np.ndarray, phat: float) -> np.ndarray:
    """Rút từng bài từ nền lên. Thiếu bài học trước thì KHÓ nắm hơn chứ không phải không thể: mức phạt trừ vào logit."""
    p = np.clip(p, 1e-5, 1 - 1e-5)
    lo = np.log(p / (1 - p))
    z = np.zeros(p.shape, bool)
    # Bài nền luôn có ít tổ tiên hơn bài cần nó, nên xếp theo số tổ tiên là một thứ tự hợp lệ.
    for l in np.argsort(dt.bao.sum(1), kind="stable"):
        thieu = 1 - z[:, dt.can[l]].mean(1) if dt.can[l] else 0.0
        z[:, l] = rng.random(len(p)) < sig(lo[:, l] - phat * thieu)
    return z


def _beta(rng, tb, chac, n=None):
    """Beta theo trung bình và độ chụm, dễ đọc hơn cặp (a, b)."""
    tb = np.clip(tb, 0.02, 0.98)
    return rng.beta(tb * chac, (1 - tb) * chac, n)


def _dat_muc_tieu(rng, khai: Khai, p_du_lieu) -> Khai:
    khai.muc_tieu = np.where(rng.random(len(khai.nam)) < p_du_lieu, 0, 1)
    return khai


# ---------------------------------------------------------------- q13: nhờ AI viết mã

# Bao nhiêu phần của bài có thể "nộp được" mà không cần hiểu. Vẽ hình, giao diện, pandas, SQL: dán đề vào là ra mã chạy.
# Khái niệm, đọc biểu đồ, phép tính tay: AI không để lại sản phẩm nào để nộp, nên người đã học thì còn giữ được.
AI_LAM_HO = {"PY": 0.55, "NP": 0.7, "PD": 0.9, "VZ": 0.95, "SY": 0.8, "CT": 0.7, "RC": 0.3, "GU": 1.0, "EX": 0.7, "RD": 0.8, "TH": 0.85,
             "F": 0.1, "M": 0.45, "C": 0.35, "S": 0.85, "D": 0.6, "A": 0.4, "B": 0.4, "I": 0.4, "Q": 0.45, "T": 0.45, "P": 0.4, "O": 0.6,
             "Z": 0.85, "AD": 0.6, "USTH": 0.8, "ML": 0.75}
AI_LAM_HO_RIENG = {
    0.15: "PY01-PY05 NP01 NP02 VZ01 VZ10 VZ24 CT01 GU01 S04 ML01",
    0.35: "PY06 PY09 PY10 NP04 NP06 NP07 NP10 PD02 SY04 CT03-CT06 CT09 ML13 ML17 S01 TH06",
    0.75: "PY16 PY12 PY08",
    1.0: "PY17 PY18 SY03 SY14 SY19-SY23 NP18 PD15 PD19 PD22 PD27 S10 S14-S17 ML22 ML25 ML28",
}


def q13_nho_ai_viet_ma(rng, n: int, dt: DoThi):
    kho, ho, mach = _bang(dt, KHO_CHUNG, KHO_RIENG), _bang(dt, AI_LAM_HO, AI_LAM_HO_RIENG), _mach(dt)
    nam = nam_hoc(rng, n)

    # Người vững thật là thiểu số nhưng lớp nào cũng có: thấp nhất cỡ một người trong hai mươi, cao nhất ba người trong mười.
    vung = rng.random(n) < rng.uniform(0.05, 0.30)
    # Lệ thuộc AI (0..1). Trung bình nhóm rộng, vì có lớp thầy cấm và có lớp thầy khuyến khích dùng.
    phu = np.where(vung, _beta(rng, 0.18, 8, n), _beta(rng, rng.uniform(0.50, 0.85), 6, n))
    # Hiểu chung sau khi đã đi qua một môn. Lớp yếu và lớp khá lệch nhau chừng một bậc logit.
    hieu = rng.normal(rng.uniform(-0.3, 0.9), 0.7, n) + vung * rng.uniform(0.7, 1.5) + rng.uniform(0.0, 0.25) * (nam - 1)

    # Đã đi qua MÔN nào: nền gần như ai cũng gặp, SQL và ML tới từ năm 2, ruột của hệ quản trị thì hiếm.
    goc = np.array([1.2, -0.7, -0.6, -0.6, -0.9, -2.4, -1.9, -1.7, -2.0, -3.1, -4.0, -2.0]) + rng.normal(0, 0.6, len(MACH))
    doc = np.array([0.9, 0.8, 0.9, 0.8, 0.7, 0.9, 0.5, 1.2, 1.1, 0.8, 0.7, 1.0])
    # Người dùng AI nhận cả đồ án vượt sức, nên bề RỘNG tăng nhẹ theo mức lệ thuộc; người vững cũng tự mò rộng hơn.
    rong = rng.normal(0, 0.6, n) + rng.uniform(0.0, 0.8) * (phu - 0.5) + 0.5 * vung
    da_qua = rng.random((n, len(MACH))) < sig(goc + doc * (nam[:, None] - 1) + rong[:, None])
    # Trong một môn đã học, bài càng khó càng ít khi chạm tới.
    cham = da_qua[:, mach] & (rng.random((n, dt.L)) < sig(rng.uniform(1.5, 3.0) - 0.8 * kho))

    # Lệ thuộc bào mòn đúng chỗ AI làm hộ được. Hệ số 1.5..3.5: từ "hơi mai một" tới "gần như chỉ biết dán".
    mon = rng.uniform(1.5, 3.5)
    lech_bai, lech_mach = rng.normal(0, 0.4, dt.L), rng.normal(0, 0.6, (n, len(MACH)))
    lo = hieu[:, None] + lech_mach[:, mach] + lech_bai - kho - mon * phu[:, None] * ho
    # Chưa từng gặp bài thì vẫn có người biết lẻ (xem video, đoán từ bài tương tự), nhưng hiếm.
    lo -= np.where(cham, 0.0, rng.uniform(2.5, 4.5))
    # Hổng nền phạt nhẹ tới vừa: kiến thức nhặt từ các đoạn mã AI viết vốn rời rạc.
    z = _rut_theo_do_thi(rng, dt, sig(lo), rng.uniform(0.4, 2.0))

    # Lời khai bám vào "đã từng nộp bài chạy được", không bám vào điều mình tự làm được. Có người biết mình dựa AI nên khai dè dặt.
    da_nop = da_qua[:, [MACH.index(MACH_CUA_MOC[m]) for m in TEN_MOC]]
    tu_tin = rng.normal(0, 0.8, (n, 1))
    khai_da_nop = sig(rng.uniform(0.2, 2.2) + tu_tin)
    khai_chua = sig(rng.uniform(-4.0, -2.4) + tu_tin)
    khai = khai_khao_sat(rng, z, nam, dt, khai_qua=np.where(da_nop, khai_da_nop, khai_chua),
                         khai_thieu=np.broadcast_to(rng.uniform(0.03, 0.20), (n, 4)), bo_qua=rng.uniform(0.05, 0.35))
    _dat_muc_tieu(rng, khai, rng.uniform(0.35, 0.75))

    # Câu gõ kết quả: đoán mò khó trúng. Người quen đọc lướt mã AI thì dò tay kém, nên đã nắm vẫn trượt nhiều hơn.
    doan = rng.uniform(0.02, 0.12) + rng.uniform(0.0, 0.06, n)
    truot = rng.uniform(0.06, 0.18) + rng.uniform(0.02, 0.18) * phu
    # Mở AI ngay lúc trả lời: thiểu số, nghiêng về người lệ thuộc nhiều, và không phải câu nào họ cũng mở.
    mo_ai = rng.random(n) < np.clip(rng.uniform(0.05, 0.30) * (0.4 + 1.0 * phu), 0, 0.45)
    luon = np.where(mo_ai, rng.uniform(0.4, 1.0, n), 0.0)
    dung_ai = rng.uniform(0.80, 0.97)
    doan = (1 - luon) * doan + luon * dung_ai
    truot = (1 - luon) * truot + luon * (1 - dung_ai) * 0.5  # đã nắm thì còn soát lại được câu AI trả lời sai
    return z, khai, {"doan": doan, "truot": truot}


# ---------------------------------------------------------------- q14: từ ngôn ngữ khác hoặc bảng tính sang

GOC = ("c", "java", "pascal", "bang_tinh")

# Ý TƯỞNG của bài đã có sẵn tới đâu (0..1) nhờ nền cũ, chưa tính cú pháp. Bài không ghi thì coi như lạ.
Y_TUONG = {
    # C: vòng lặp, hàm, mảng, tệp, tiến trình. Không có dict, class, ngoại lệ.
    "c": {
        0.95: "PY01 PY04 PY05 PY09 PY14-PY16 NP01 NP02 SY13",
        0.75: "PY06 PY07 PY10 PY17 NP03 NP06 NP07 NP09 NP10 NP20 SY11 SY15 SY16 EX07",
        0.5: "PY02 PY11 NP04 NP05 NP08 NP11 NP12 NP19 NP22 SY02 SY12 SY17 SY18 CT01 CT02 CT07 CT09 CT10 CT12 M04 M06 EX04 RD02",
        0.3: "PY12 PY18 SY04 SY05 SY19 NP13 NP14 NP16 CT03-CT06 CT08 CT14 CT15 M01 M05 RD03 RD04 I01 I02",
    },
    # Java: hướng đối tượng, ngoại lệ, collection, luồng, giao diện sự kiện; thỉnh thoảng đã gọi SQL từ chương trình.
    "java": {
        0.95: "PY01 PY04-PY06 PY09 PY10 PY14-PY16 PY18 SY05-SY07 SY09-SY11 SY13",
        0.75: "PY02 PY07 PY08 PY12 PY13 PY17 NP01 NP02 SY12 SY15 SY21 SY25 GU01-GU04 EX07",
        0.5: "PY11 SY01 SY02 SY04 SY08 SY16-SY18 SY26 CT09-CT13 GU05-GU08 GU10 GU11 NP06 NP07 NP09 NP10 M04 F02 S01 S04 S18 EX05",
        0.3: "CT01 CT07 CT14 S02 S03 S06-S08 S12 D01 D02 C01 C02 M01 M03 M06 O04 GU09 GU12 SY03 SY20 SY27 SY28 NP03-NP05 NP11 NP12",
    },
    # Pascal: học từ phổ thông, nhiều người từng thi tin; vững vòng lặp và mảng, có kiểu tập hợp, hầu như không có thư viện.
    "pascal": {
        0.95: "PY01 PY04 PY05 PY09 PY14 PY15 NP01 NP02",
        0.75: "PY06 PY07 PY16 SY13 SY15 NP06 NP09 NP10",
        0.5: "PY02 PY10 PY13 PY17 NP05 NP07 NP11 NP12 SY02 SY11 M01 M04 M06 EX07 RD03",
        0.3: "PY08 NP03 NP04 NP08 NP16 NP20 SY16 M03 M05",
    },
    # Bảng tính: lọc, sắp xếp, dòng trùng, PivotTable, dò bảng, vẽ biểu đồ. Vòng lặp và hàm tự viết thì chưa.
    "bang_tinh": {
        0.95: "PD02 PD05 PD11 VZ01 VZ03 VZ04 VZ09 TH01 TH02 TH05 TH06 F01 PY05",
        0.75: "PY01 PY09 PD06 PD08-PD10 PD12-PD14 PD20 PD21 VZ05 VZ10 VZ24 TH03 TH04 TH07 NP04 NP10 NP16 SY01 SY13",
        0.5: "PY04 PY06 PY08 PD01 PD03 PD07 PD15-PD19 PD22 PD26 PD30 PD31 VZ02 VZ06 VZ08 VZ11 VZ12 VZ15 VZ27 NP01 NP09 NP11-NP13"
             " NP15 NP17 F02 C01 S04 S06 S07 ML02 ML14",
        0.3: "PY07 PD24 PD25 PD32 VZ07 VZ13 VZ14 VZ16 VZ17 VZ20 VZ22 VZ23 NP06 NP07 NP14 SY02 S02 S05 S08 S18 D01 B03 ML01 ML03 ML04"
             " ML13",
    },
}

# Bài đòi đúng cú pháp Python hoặc SQL tới đâu (0..1). Lát cắt, f-string, except, loc: có ý tưởng vẫn viết sai.
CU_PHAP = {"PY": 0.6, "NP": 0.6, "PD": 0.8, "VZ": 0.7, "SY": 0.6, "CT": 0.55, "RC": 0.1, "GU": 0.6, "EX": 0.65, "RD": 0.7, "TH": 0.75,
           "F": 0.05, "M": 0.05, "C": 0.15, "S": 0.7, "D": 0.15, "A": 0.3, "B": 0.1, "I": 0.05, "Q": 0.1, "T": 0.15, "P": 0.05, "O": 0.4,
           "Z": 0.6, "AD": 0.25, "USTH": 0.5, "ML": 0.4}
CU_PHAP_RIENG = {
    0.1: "PY01 VZ01 VZ10 VZ24 CT01 CT03-CT06 CT09 GU01 EX04 EX05",
    0.35: "PY02 PY04 PY05 PY15 NP01 NP02 NP07 NP20 SY13 S01 S02 VZ09",
    0.8: "PY07 PY08 PY11 PY17 PY18 NP14 NP18 SY03 SY06 S08 S10",
}

HE_DIEU_HANH = "CT01-CT07 CT09 CT10 CT12 EX04 I01 I02"
CO_SO_DU_LIEU = "F01 F02 C01-C04 M01 M03 S01-S09 S12 D01-D06 T01 USTH01-USTH05"


def q14_chuyen_ngon_ngu(rng, n: int, dt: DoThi):
    kho, vap = _bang(dt, KHO_CHUNG, KHO_RIENG), _bang(dt, CU_PHAP, CU_PHAP_RIENG)
    y = np.stack([_bang(dt, 0.0, Y_TUONG[g]) for g in GOC])
    la_sql = np.isin(dt.mang, [3, 4])[dt.cum]

    # Dirichlet gần 1: có lớp toàn dân C, có lớp nửa là người đi làm. Pascal ít dần vì phổ thông đã chuyển sang Python.
    goc = rng.choice(4, n, p=rng.dirichlet([1.6, 1.2, 0.6, 1.4]))
    ma_may = goc < 3
    # Người đi làm không có "năm học" đúng nghĩa; giả định họ chọn các năm cuối khi khảo sát hỏi.
    nam = np.where(ma_may, nam_hoc(rng, n), 3 + (rng.random(n) < 0.6))

    # Nền cũ sâu tới đâu: vừa học một kỳ rồi quên, hoặc dùng hằng ngày. Hệ số nhân vào bảng ý tưởng.
    sau = _beta(rng, rng.uniform(0.55, 0.88), 6, n)
    luc = rng.normal(rng.uniform(-0.4, 0.5), 0.8, n)
    muc = y[goc] * (0.35 + 0.65 * sau[:, None])
    # Một phần dân kỹ thuật từ năm 2 đã qua môn hệ điều hành hoặc cơ sở dữ liệu ở trường, trước cả khi biết Python.
    for mon, co in ((HE_DIEU_HANH, rng.uniform(0.10, 0.55)), (CO_SO_DU_LIEU, rng.uniform(0.10, 0.55))):
        hoc = ma_may & (nam >= 2) & (rng.random(n) < co)
        them = _bang(dt, 0.0, {1.0: mon}) * hoc[:, None] * rng.uniform(0.4, 0.8, (n, 1))
        muc = np.maximum(muc, them)
    da_hoc_csdl = hoc  # môn đứng cuối vòng lặp

    # Có ý tưởng hay không: bài lạ hẳn thì gần như không, bài đã quen thì gần như có; khó và năng lực chỉ dịch thêm.
    lech = rng.normal(0, 0.6, (n, dt.U))[:, dt.cum] + rng.normal(0, 0.4, dt.L)
    y_tuong = sig(-3.6 + rng.uniform(4.8, 6.4) * muc + 0.8 * luc[:, None] - 0.45 * kho + lech)

    # Đã chạm Python hay SQL chưa. Trung bình nhóm từ "vừa cài xong" tới "viết được vài tuần".
    quen_py = _beta(rng, rng.uniform(0.06, 0.50), 4, n)
    # Dân Java và người đi làm hay phải lấy số từ cơ sở dữ liệu hơn dân C và Pascal.
    quen_sql = _beta(rng, rng.uniform(0.04, 0.30) + np.array([0.0, 0.12, 0.0, 0.08])[goc] + 0.30 * da_hoc_csdl, 4, n)
    quen = np.where(la_sql, quen_sql[:, None], quen_py[:, None])
    # Ý tưởng chỉ thành "nắm bài" khi qua được cú pháp; bài thuần khái niệm thì gần như không bị trừ.
    chuyen = y_tuong * (1 - rng.uniform(0.75, 1.0) * vap * (1 - quen))

    # Phần học thẳng trong Python/SQL: đi từ bài dễ, dừng sớm vì mới bắt đầu. Kiến thức hệ thống và ML gần như chưa đụng tới.
    toi = _bang(dt, {**{k: 0.0 for k in KHO_CHUNG}, "PY": 1.0, "NP": 0.45, "PD": 0.45, "VZ": 0.35, "SY": 0.25, "TH": 0.25, "GU": 0.08,
                     "F": 1.0, "C": 0.5, "S": 0.9, "D": 0.35, "USTH": 0.4, "ML": 0.08, "RD": 0.1, "EX": 0.15}, {})
    hoc_thang = quen * toi * sig(0.9 * luc[:, None] + rng.uniform(0.2, 1.4) - 1.3 * kho)
    p = 1 - (1 - chuyen) * (1 - hoc_thang)
    # Phạt hổng nền rất nhẹ: họ biết pandas-kiểu-PivotTable mà chưa biết vòng lặp, biết class mà chưa biết lát cắt.
    z = _rut_theo_do_thi(rng, dt, p, rng.uniform(0.0, 0.8))

    # Khảo sát hỏi "đã làm được việc nào". Người đã viết vòng lặp ở ngôn ngữ khác chia hai phe: tính luôn, hoặc nghĩ phải là Python.
    tinh_luon = rng.random(n) < rng.uniform(0.35, 0.90)
    qua = np.empty((n, 4))
    qua[:, 0] = np.where(ma_may, np.where(tinh_luon, rng.uniform(0.75, 0.95), rng.uniform(0.05, 0.25)), rng.uniform(0.02, 0.10))
    qua[:, 1] = rng.uniform(0.01, 0.06)
    # Người dùng PivotTable đôi khi nghĩ đó cũng là "gộp nhóm"; dân viết mã thì biết mình chưa dùng pandas.
    qua[:, 2] = np.where(ma_may, rng.uniform(0.01, 0.06), rng.uniform(0.03, 0.25))
    qua[:, 3] = np.clip(0.02 + rng.uniform(0.3, 0.8) * quen_sql + 0.15 * da_hoc_csdl, 0, 0.85)
    # Khai thiếu nhiều hơn thường lệ: không nhận ra việc mình biết dưới cái tên của thư viện.
    thieu = np.full((n, 4), rng.uniform(0.08, 0.35))
    thieu[:, 1:3] = rng.uniform(0.15, 0.55)
    khai = khai_khao_sat(rng, z, nam, dt, khai_qua=qua, khai_thieu=thieu, bo_qua=rng.uniform(0.05, 0.35))
    # Người từ bảng tính sang phần lớn vì dữ liệu; dân lập trình thì tản hơn.
    _dat_muc_tieu(rng, khai, np.where(ma_may, rng.uniform(0.30, 0.65), rng.uniform(0.60, 0.95)))

    # Gõ kết quả một đoạn mã Python: dân lập trình suy ra được dù chưa nắm bài; bảng tính thì hiếm.
    doan = np.where(ma_may, rng.uniform(0.10, 0.32), rng.uniform(0.02, 0.12)) * rng.uniform(0.7, 1.3, n)
    # Đã nắm mà vẫn trượt vì thói quen cũ: 7/2 ra 3, chỉ số đếm từ 1, in true thay cho True. Quen Python rồi thì bớt.
    thoi_quen = rng.uniform(0.05, 0.25) * np.array([1.0, 0.8, 1.1, 0.7])[goc]
    truot = np.clip(rng.uniform(0.05, 0.15) + thoi_quen * (1 - quen_py) + rng.uniform(-0.02, 0.04, n), 0.02, 0.5)
    return z, khai, {"doan": np.clip(doan, 0.01, 0.5), "truot": truot}
