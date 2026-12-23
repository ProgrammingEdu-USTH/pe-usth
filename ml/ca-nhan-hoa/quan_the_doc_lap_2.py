"""Hai quần thể người học GIẢ LẬP để kiểm mô hình đúng MỘT lần trên dữ liệu nó chưa thấy.

Mọi con số ở đây đặt bằng tay, chưa khớp với người thật. Không số nào lấy từ khảo sát hay nhật ký.
Người viết KHÔNG đọc mô hình, đặc tả, kết quả hay các quần thể có trước. Chỉ đọc `do_thi.py`, và phần khai báo
của `nguoi_hoc_gia.py` (docstring, Khai, QuanThe, sig, khai_khao_sat, nam_hoc, tra_loi).
Nội dung từng bài được suy từ mã bài và quan hệ học trước, không mở bài ra đọc. Ví dụ nhóm M được hiểu là toán nền
(tập hợp, logic), nhóm C là khái niệm bảng và khoá. Chỗ suy sai thì con số sai theo.

  q7_sau_ky_mot    năm nhất đại học khoa học, học được 3–4 tháng, đa số vừa qua một môn lập trình nhập môn
  q8_nhieu_nganh   năm 2–4 nhiều ngành, tìm đến vì cần kỹ năng dữ liệu để đi thực tập

Cách dựng chung: mỗi kiểu người có một bảng "tỉ lệ nắm" dọc theo từng nhóm bài. Bảng đó xê dịch theo khoá, theo
từng bài và theo từng người. Sau đó bỏ bớt những bài mà phần nền của nó còn thiếu nhiều, nên tỉ lệ nắm cuối cùng thấp
hơn số ghi trong bảng.
"""
from __future__ import annotations

import re

import numpy as np

from do_thi import MOC, DoThi
from nguoi_hoc_gia import MUC_TIEU, Khai, khai_khao_sat, sig

# Tỉ lệ nắm của nhóm bài không có trong bảng. Không để 0 tuyệt đối vì đời thật luôn có người tình cờ biết.
GAN_NHU_KHONG = 0.003
# Các vùng mà một người có thể giỏi hoặc kém riêng. Tách SQL khỏi lý thuyết vì có người viết được câu lệnh
# mà không nói được khoá ngoại là gì, và ngược lại.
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
    """Bảng của một kiểu người -> logit từng bài. Mỗi nhóm bài khai vài mốc cách đều từ bài đầu tới bài cuối."""
    ra = np.full(len(dau), _logit(GAN_NHU_KHONG))
    for ma, moc in bang.items():
        o = np.flatnonzero(dau == ma)
        ra[o] = np.interp(np.linspace(0, 1, len(o)), np.linspace(0, 1, len(moc)), _logit(np.array(moc, float)))
    return ra


def _nen_logit(rng, bang: list[dict], loai, dt, dau, lech_kieu, lech_bai) -> np.ndarray:
    """Logit nền n×L, có xê dịch chung của cả khoá."""
    B = np.stack([_doc_bang(b, dau) for b in bang])
    # Mỗi khoá dạy một kiểu: thầy kỹ hay lướt làm cả nhóm bài cao lên hoặc thấp đi.
    ten = list(dict.fromkeys(dau))
    nhom = np.array([ten.index(d) for d in dau])
    B = B + rng.normal(0, lech_kieu, (len(bang), len(ten)))[:, nhom]
    # Có bài thầy bỏ qua, có bài ra thi nên ai cũng ôn. Lệch này chung cho cả khoá. Phần chưa ai dạy thì lệch ít.
    B = B + rng.normal(0, lech_bai, dt.L)
    return B[loai]


def _rieng_theo_vung(rng, n, dau, sd) -> np.ndarray:
    """Mỗi người có vùng mạnh vùng yếu riêng, không liên quan tới học lực chung."""
    z = np.zeros((n, len(dau)))
    for ma in VUNG.values():
        z[:, np.isin(dau, ma)] = rng.normal(0, sd, n)[:, None]
    return z


def _boc(rng, x, dt: DoThi, can_nen) -> np.ndarray:
    """Logit -> nắm hay không. Bài thiếu nền thì dễ rơi mất, nhưng không rơi hết.

    Đồ thị học trước là ý của người soạn khoá. Người học ngoài đời vẫn biết lỗ chỗ, nên đây là sức kéo chứ không phải
    luật cứng. `can_nen` càng lớn thì người đó càng phải có nền mới hiểu; người học theo mẫu có sẵn thì con số này nhỏ.
    """
    z = rng.random(x.shape) < sig(x)
    # Cộng 2 vào cả hai vế: thiếu đúng một bài nền duy nhất thì chưa đủ để kết luận là không biết gì.
    # Ví dụ tập hợp học từ lớp 10, đâu cần biết cơ sở dữ liệu là gì.
    co = (z.astype(np.float32) @ dt.bao.T + 2) / (dt.bao.sum(1) + 2)
    return z & (rng.random(x.shape) < co ** can_nen[:, None])


def _khai(rng, nam_bai, nam, dt, loai, qua, thieu, bo_qua, tich_het, thich_du_lieu) -> Khai:
    """Lời khai. `qua` là số kiểu × 4 mốc × 2: mức khai quá khi chưa biết gì gần đó, và khi đã biết gần hết phần nền."""
    n = len(nam_bai)
    moc = [dt.so(m) for m in MOC.values()]
    # Người biết gần tới mốc hay tưởng mình đã tới. Người còn xa thì ít khi tích nhầm.
    gan = np.stack([nam_bai[:, dt.bao[m].astype(bool)].mean(1) for m in moc], 1)
    khai_qua = qua[loai, :, 0] + (qua[loai, :, 1] - qua[loai, :, 0]) * gan
    # Tự tin là tính người: ai đã nói quá ở ô này thì cũng hay nói quá ở ô kia, và ít khi quên khoe.
    tu_tin = rng.normal(0, rng.uniform(0.4, 0.8), n)[:, None]
    khai = khai_khao_sat(rng, nam_bai, nam, dt, khai_qua=sig(_logit(khai_qua) + tu_tin),
                         khai_thieu=sig(_logit(thieu[loai]) - tu_tin), bo_qua=bo_qua[loai])
    # Luôn có vài người tích hết cho xong rồi vào học.
    khai.moc |= (rng.random(n) < tich_het)[:, None] & khai.da_hoi[:, None]
    du_lieu, nhieu_mang = MUC_TIEU.index("du-lieu"), MUC_TIEU.index("nhieu-mang")
    khai.muc_tieu = np.where(rng.random(n) < thich_du_lieu[loai], du_lieu, nhieu_mang)
    return khai


def _u(rng, *khoang) -> np.ndarray:
    """Rút một số trong từng khoảng (thấp, cao)."""
    k = np.array(khoang, float)
    return rng.uniform(k[..., 0], k[..., 1])


# ---------------------------------------------------------------- q7: năm nhất sau kỳ một
KIEU_Q7 = ("hoc-python", "hoc-c", "hoc-lo-mo", "tin-pho-thong", "nganh-khac")
# Các mốc của PY đứng quanh PY01, PY05, PY09, PY14, PY18: cài đặt, biến và kiểu, danh sách, vòng lặp và hàm, bài gộp.
BANG_Q7 = [
    # Học Python ở trường: chắc phần giữa. Phần cài đặt yếu vì phòng máy đã cài sẵn. Cuối môn thì vội nên tụt.
    {"PY": (.70, .88, .80, .66, .50), "NP": (.07, .03, .01), "PD": (.04, .01, .004), "VZ": (.06, .01, .005),
     "SY": (.05, .02, .01), "EX": (.05, .02), "F": (.14, .10), "M": (.50, .25, .12), "C": (.08, .03), "S": (.02, .005),
     "ML": (.12, .04, .02)},
    # Học C ở trường: hiểu biến, rẽ nhánh, vòng lặp, hàm. Danh sách và từ điển của Python thì lạ, cú pháp cũng lạ.
    {"PY": (.35, .60, .38, .48, .28), "NP": (.03, .01, .005), "PD": (.01, .005), "VZ": (.02, .005),
     "SY": (.05, .02, .01), "EX": (.02, .01), "F": (.14, .10), "M": (.50, .25, .15), "C": (.07, .03), "S": (.02, .005),
     "ML": (.10, .03, .02)},
    # Học lơ mơ: qua môn nhờ thuộc đề cũ. Nhớ được phần đầu, tới vòng lặp và hàm thì mất hút.
    {"PY": (.45, .60, .38, .20, .09), "NP": (.015, .005), "PD": (.01, .004), "VZ": (.01, .004), "SY": (.02, .01),
     "F": (.09, .06), "M": (.30, .12, .05), "C": (.04, .02), "S": (.01, .004), "ML": (.05, .02, .01)},
    # Học tin từ phổ thông, có người thi học sinh giỏi: vòng lặp, hàm, mảng rất chắc. Chưa đụng tới dữ liệu bảng.
    # Vài người đã học Access hoặc SQL trong sách Tin 11, nên phần cơ sở dữ liệu nhỉnh hơn các kiểu khác.
    {"PY": (.82, .95, .93, .92, .80), "NP": (.20, .08, .03), "PD": (.10, .03, .01), "VZ": (.12, .03, .01),
     "SY": (.25, .12, .06), "CT": (.06, .02), "EX": (.18, .06), "F": (.40, .30), "M": (.65, .45, .40),
     "C": (.25, .12), "S": (.15, .04, .01), "ML": (.18, .06, .03)},
    # Ngành sinh, hoá, vũ trụ: có học chung môn nhập môn nhưng gần như không tự viết dòng nào.
    {"PY": (.28, .34, .17, .09, .04), "NP": (.015, .005), "PD": (.008, .004), "VZ": (.01, .004), "SY": (.01, .005),
     "F": (.08, .05), "M": (.38, .15, .06), "C": (.04, .02), "S": (.008, .004), "ML": (.08, .03, .01)},
]


def _q7(rng, n, dt: DoThi):
    dau = _dau_ma(dt)
    # Ngành khác chiếm phần lớn vì trường khoa học có nhiều ngành thực nghiệm. Dân tin phổ thông chỉ lác đác.
    khac, pho_thong, lo_mo = _u(rng, (.28, .45), (.04, .11), (.28, .42))
    # Khoá thì dạy Python, khoá thì dạy C. Ít khi chia đôi đều.
    py = np.clip(rng.beta(.9, .7), .10, .92)
    con = 1 - khac - pho_thong
    p = np.array([con * (1 - lo_mo) * py, con * (1 - lo_mo) * (1 - py), con * lo_mo, pho_thong, khac])
    loai = rng.choice(5, n, p=p / p.sum())

    # Mới chỉ có phần Python là được dạy, nên chỉ phần đó mới có chuyện bài dạy kỹ bài bỏ qua.
    x = _nen_logit(rng, BANG_Q7, loai, dt, dau, lech_kieu=.25, lech_bai=np.where(dau == "PY", rng.uniform(.3, .6), .2))
    cham = rng.normal(0, 1, n)
    # Học lực chung kéo phần Python mạnh nhất vì đó là thứ vừa được dạy. Các phần khác chưa ai dạy nên kéo nhẹ.
    x += np.where(dau == "PY", rng.uniform(.7, 1.1), rng.uniform(.25, .5)) * cham[:, None]
    x += _rieng_theo_vung(rng, n, dau, rng.uniform(.3, .6))
    # Toán khá thì đỡ hơn một chút ở mảng số, học máy và tập hợp. Đỡ một chút thôi: chưa ai học bài đó cả.
    toan = .35 * cham + np.sqrt(1 - .35 ** 2) * rng.normal(0, 1, n)
    x += toan[:, None] * (rng.uniform(.10, .30) * (dau == "NP") + rng.uniform(.25, .50) * (dau == "ML")
                          + rng.uniform(.40, .70) * (dau == "M"))
    # Nghỉ một hai tuần là hổng liền vài bài. Kỳ đầu xa nhà nên chuyện này hay gặp.
    vi_tri = np.where(dau == "PY", np.cumsum(dau == "PY"), 0)
    dau_ho, dai = rng.integers(4, 17, n), rng.integers(2, 6, n)
    ho = (rng.random(n) < rng.uniform(.2, .4))[:, None] & (vi_tri >= dau_ho[:, None]) & (vi_tri < (dau_ho + dai)[:, None])
    x -= rng.uniform(1.2, 2.2) * ho
    # Một nhúm tò mò xem video "học AI" trước. Họ biết vài bài đầu, càng về sau càng không.
    to_mo = rng.random(n) < rng.uniform(.03, .08) + .05 * (loai == 3)
    for ma, them in (("NP", 2.2), ("PD", 2.0), ("VZ", 1.8), ("ML", 2.0)):
        o = np.flatnonzero(dau == ma)
        x[:, o] += to_mo[:, None] * them * np.linspace(1, .1, len(o))
    # Người mới cần nền thật sự. Riêng người học lơ mơ thì học vẹt được vài bài rời nên cần ít hơn.
    can_nen = _u(rng, (.6, 1.0), (.5, .9), (.3, .6), (.4, .8), (.4, .8))[loai]
    nam_bai = _boc(rng, x, dt, can_nen)

    # Bốn cột: hàm và vòng lặp, numpy, pandas, SQL GROUP BY. Mỗi ô: mức khai quá khi còn xa mốc, khi đã gần mốc.
    qua = _u(rng,
             # Học Python ổn: điểm khá nên tin là làm được. Ba thứ sau chưa nghe tên nên không tích.
             [[(.05, .15), (.30, .55)], [(.005, .02), (.05, .15)], [(.005, .02), (.04, .12)], [(.002, .01), (.02, .06)]],
             # Học C: viết hàm và vòng lặp bằng C rồi nên tích ngay, dù chưa viết bằng Python bao giờ.
             [[(.25, .45), (.55, .80)], [(.003, .01), (.03, .10)], [(.003, .01), (.02, .08)], [(.002, .01), (.02, .06)]],
             # Lơ mơ: đã qua môn thì coi như đã làm được. Đây là kiểu khai quá thật thà nhất.
             [[(.18, .35), (.45, .70)], [(.01, .04), (.05, .15)], [(.005, .03), (.05, .12)], [(.005, .02), (.03, .08)]],
             # Tin phổ thông: nghe tên numpy nhiều nên hay nhận là biết. SQL thì lẫn với Access đã học.
             [[(.10, .20), (.40, .65)], [(.02, .06), (.15, .35)], [(.02, .05), (.10, .25)], [(.02, .06), (.12, .30)]],
             # Ngành khác: không nhận mình biết lập trình. Tích nhầm chủ yếu do đọc lướt.
             [[(.03, .08), (.12, .28)], [(.003, .01), (.02, .06)], [(.003, .01), (.02, .06)], [(.003, .01), (.02, .06)]])
    thieu = _u(rng,
               [(.08, .20), (.20, .45), (.20, .45), (.20, .45)],
               [(.06, .15), (.20, .45), (.20, .45), (.20, .45)],
               [(.10, .25), (.30, .55), (.30, .55), (.30, .55)],
               # Dân tin gần như không quên khoe phần lập trình.
               [(.01, .06), (.10, .30), (.10, .30), (.15, .35)],
               # Ngành khác biết cũng ngại nhận, vì so mình với bạn ngành tin.
               [(.30, .55), (.40, .65), (.40, .65), (.40, .65)])
    # Dân tin muốn vào học luôn nên bấm "Để sau" nhiều. Người học đều thì điền đủ.
    bo_qua = _u(rng, (.05, .15), (.05, .15), (.10, .25), (.15, .35), (.12, .30))
    # Năm nhất chưa nghĩ tới nghề, nên phần lớn chọn mục tiêu rộng. Ngành khác nghiêng về dữ liệu để làm thí nghiệm.
    thich = _u(rng, (.35, .55), (.30, .50), (.35, .55), (.20, .40), (.50, .70))
    nam = np.ones(n, int)
    khai = _khai(rng, nam_bai, nam, dt, loai, qua, thieu, bo_qua, rng.uniform(.005, .02), thich)
    return nam_bai, khai, loai


# ---------------------------------------------------------------- q8: năm 2–4 nhiều ngành
KIEU_Q8 = ("hoc-csdl", "chi-excel", "theo-notebook", "tin-manh", "phong-thi-nghiem")
BANG_Q8 = [
    # Đã học môn cơ sở dữ liệu: truy vấn cơ bản chắc, thiết kế bảng tạm được, chỉ mục và giao dịch chỉ nhớ định nghĩa.
    # Python học từ năm nhất rồi bỏ đó.
    {"PY": (.55, .70, .56, .46, .32), "NP": (.07, .03, .01), "PD": (.10, .03, .01), "VZ": (.08, .02, .01),
     "SY": (.10, .05, .02), "CT": (.03, .01), "EX": (.04, .02), "F": (.92, .88), "M": (.70, .50, .32),
     "C": (.88, .72), "S": (.93, .82, .58, .32), "D": (.72, .48, .32), "A": (.38, .15), "B": (.32, .10),
     "I": (.45, .20), "Q": (.18, .06), "T": (.38, .15), "P": (.10, .03), "O": (.10, .03), "Z": (.15, .10),
     "AD": (.05, .02, .01), "USTH": (.03, .01), "ML": (.10, .04, .02)},
    # Chỉ biết Excel: hiểu lọc, gộp nhóm, biểu đồ nhưng bằng chuột. Hiểu ý của bảng và khoá, chưa viết được câu lệnh nào.
    {"PY": (.22, .26, .12, .06, .03), "NP": (.02, .008, .004), "PD": (.05, .015, .005), "VZ": (.05, .02, .008),
     "SY": (.015, .005), "F": (.32, .22), "M": (.28, .12, .05), "C": (.18, .06), "S": (.05, .02, .005),
     "D": (.05, .01), "ML": (.06, .02, .01)},
    # Làm theo notebook cho bài tập lớn: đọc tệp, lọc, gộp nhóm, vẽ hình đều làm được khi có mẫu.
    # Vòng lặp và hàm lại yếu vì notebook ít khi bắt tự viết.
    {"PY": (.72, .68, .60, .42, .28), "NP": (.42, .20, .08), "PD": (.80, .64, .36, .14, .06), "VZ": (.68, .38, .16, .06),
     "SY": (.05, .03, .03), "EX": (.08, .03), "RD": (.05, .02), "TH": (.03, .01), "F": (.22, .15), "M": (.38, .18, .08),
     "C": (.12, .05), "S": (.09, .03, .01), "D": (.02, .01), "ML": (.32, .16, .08)},
    # Tin mạnh: lập trình chắc, đã học cơ sở dữ liệu, biết hệ thống. Thư viện dữ liệu thì biết phần đầu vì tự học khi cần.
    {"PY": (.94, .97, .95, .93, .88), "NP": (.68, .45, .25), "PD": (.55, .32, .14, .07), "VZ": (.52, .24, .10),
     "SY": (.62, .45, .30), "CT": (.48, .26, .15), "GU": (.14, .05), "EX": (.45, .20), "RC": (.15,), "RD": (.15, .06),
     "TH": (.06, .02), "F": (.92, .90), "M": (.82, .66, .62), "C": (.85, .70), "S": (.92, .78, .60, .36),
     "D": (.66, .46, .30), "A": (.42, .20), "B": (.50, .22), "I": (.58, .32), "Q": (.30, .12), "T": (.52, .26),
     "P": (.24, .08), "O": (.18, .07), "Z": (.35, .25), "AD": (.14, .06, .03), "USTH": (.05, .02), "ML": (.46, .28, .16)},
    # Ngành thực nghiệm có dùng Python hoặc MATLAB ở phòng lab: mảng số và vẽ đồ thị khá, toán khá.
    # Cơ sở dữ liệu thì chưa từng thấy, vì số liệu của họ nằm trong tệp.
    {"PY": (.72, .78, .66, .54, .42), "NP": (.76, .54, .28), "PD": (.30, .12, .04), "VZ": (.72, .44, .18),
     "SY": (.10, .05, .03), "EX": (.12, .06), "RD": (.22, .10), "F": (.10, .07), "M": (.50, .25, .15), "C": (.05, .02),
     "S": (.015, .005), "ML": (.36, .18, .08)},
]


def _q8(rng, n, dt: DoThi):
    dau = _dau_ma(dt)
    # Người tìm tới vì thiếu kỹ năng, nên nhóm Excel và nhóm làm theo mẫu đông. Tin mạnh có tới nhưng ít.
    p = rng.dirichlet([9, 9, 9, 5, 5])
    loai = rng.choice(5, n, p=p)
    # Năm ba đông nhất vì kỳ thực tập nằm ở đó. Môn cơ sở dữ liệu thường học từ năm hai trở đi nên nhóm đó già hơn.
    # Tin mạnh cũng già hơn vì cần thời gian mới mạnh. Nhóm Excel trẻ hơn vì chưa có môn nào bắt lập trình.
    p_nam = rng.dirichlet([6, 10, 5], 5) * np.array([[.6, 1.2, 1.3], [1.2, 1, .8], [1, 1, 1], [.8, 1.1, 1.1], [1, 1, 1]])
    p_nam /= p_nam.sum(1, keepdims=True)
    nam = 2 + (rng.random(n)[:, None] > np.cumsum(p_nam[loai], 1)[:, :2]).sum(1)

    x = _nen_logit(rng, BANG_Q8, loai, dt, dau, lech_kieu=.3, lech_bai=rng.uniform(.25, .5))
    kha = rng.normal(0, 1, n)
    x += rng.uniform(.35, .65) * kha[:, None]
    # Lệch vùng lớn hơn năm nhất: mỗi người đã đi một đường riêng qua vài học kỳ.
    x += _rieng_theo_vung(rng, n, dau, rng.uniform(.6, 1.0))
    toan = .3 * kha + np.sqrt(1 - .3 ** 2) * rng.normal(0, 1, n)
    x += toan[:, None] * (rng.uniform(.1, .3) * (dau == "NP") + rng.uniform(.3, .6) * (dau == "ML")
                          + rng.uniform(.3, .5) * (dau == "M"))
    # Không dùng thì quên. Hai nhóm không viết Python hằng ngày thì mỗi năm trôi qua lại mất thêm một ít.
    quen = rng.uniform(.10, .35) * (nam - 2) * np.isin(loai, (0, 1))
    x -= quen[:, None] * (dau == "PY")
    # Môn cơ sở dữ liệu học xong lâu rồi thì phần lý thuyết rơi trước, câu truy vấn rơi chậm hơn.
    cu = (np.maximum(nam - 3, 0) * (loai == 0))[:, None]
    x -= rng.uniform(.2, .5) * cu * np.isin(dau, ("D", "A", "I", "Q", "T", "P")) + rng.uniform(0, .25) * cu * (dau == "S")
    # Có người học thêm một khoá ngắn trên mạng để làm đẹp hồ sơ. Khoá nào cũng chỉ chắc phần đầu.
    hoc_them = rng.random(n) < rng.uniform(.10, .25)
    khoa_nao = rng.choice(4, n, p=[.20, .35, .30, .15])
    for i, ma in enumerate((("NP",), ("PD", "VZ"), ("F", "C", "S"), ("ML",))):
        for m in ma:
            o = np.flatnonzero(dau == m)
            x[:, o] += (hoc_them & (khoa_nao == i))[:, None] * rng.uniform(1.5, 2.5) * np.linspace(1, .2, len(o))
    # Làm theo mẫu thì không cần nền vẫn chạy được, nên nhóm notebook ít bị nền kéo xuống nhất.
    can_nen = _u(rng, (.4, .8), (.5, .9), (.15, .4), (.3, .6), (.3, .6))[loai]
    nam_bai = _boc(rng, x, dt, can_nen)

    qua = _u(rng,
             # Học cơ sở dữ liệu: đã qua môn nên tích SQL. Phần Python thì nhớ là từng làm được.
             [[(.10, .25), (.35, .60)], [(.01, .04), (.08, .20)], [(.02, .05), (.10, .25)], [(.25, .45), (.55, .80)]],
             # Chỉ Excel: thật thà với Python. Vài người thấy GROUP BY giống PivotTable nên tích.
             [[(.02, .06), (.12, .28)], [(.005, .02), (.04, .10)], [(.02, .06), (.08, .20)], [(.05, .15), (.15, .35)]],
             # Theo notebook: đã nộp bài có pandas nên nhận là biết. numpy thì vì dòng import nào cũng có nó.
             [[(.15, .30), (.40, .65)], [(.15, .30), (.40, .65)], [(.35, .55), (.65, .85)], [(.02, .06), (.08, .20)]],
             # Tin mạnh: biết mình chưa biết gì. Khai quá ít, chủ yếu do nghĩ "đọc một buổi là xong".
             [[(.10, .20), (.25, .45)], [(.03, .08), (.12, .28)], [(.03, .08), (.10, .25)], [(.05, .12), (.25, .45)]],
             # Phòng thí nghiệm: dùng mảng số hằng tuần nên nhận numpy, dù nhiều phần mới chỉ làm bằng MATLAB.
             [[(.08, .20), (.30, .50)], [(.15, .30), (.40, .65)], [(.03, .08), (.15, .30)], [(.003, .01), (.03, .08)]])
    thieu = _u(rng,
               [(.10, .25), (.25, .45), (.20, .40), (.03, .10)],
               # Nhóm Excel tự coi là không biết lập trình, có biết cũng không nhận.
               [(.30, .55), (.40, .60), (.30, .55), (.25, .50)],
               [(.10, .25), (.10, .25), (.02, .08), (.25, .50)],
               # Tin mạnh khắt khe với mình ở thư viện dữ liệu vì so với tài liệu đầy đủ.
               [(.01, .04), (.15, .35), (.20, .40), (.05, .15)],
               [(.12, .30), (.06, .18), (.20, .40), (.30, .60)])
    # Tin mạnh hay bỏ khảo sát. Nhóm Excel điền kỹ vì muốn được chỉ đường.
    bo_qua = _u(rng, (.08, .20), (.04, .14), (.08, .22), (.20, .40), (.08, .20))
    # Đến vì thực tập dữ liệu nên đa số chọn đường dữ liệu. Tin mạnh thì muốn biết rộng.
    thich = _u(rng, (.55, .75), (.70, .90), (.65, .85), (.30, .50), (.50, .70))
    khai = _khai(rng, nam_bai, nam, dt, loai, qua, thieu, bo_qua, rng.uniform(.01, .03), thich)
    return nam_bai, khai, loai


def q7_sau_ky_mot(rng, n, dt: DoThi) -> tuple[np.ndarray, Khai]:
    """Năm nhất sau kỳ một: học lập trình nhập môn không đều, nhiều người ngành khác, hầu như chưa biết cơ sở dữ liệu."""
    return _q7(rng, n, dt)[:2]


def q8_nhieu_nganh(rng, n, dt: DoThi) -> tuple[np.ndarray, Khai]:
    """Năm 2–4 nhiều ngành cần kỹ năng dữ liệu để thực tập: giỏi một vùng, trắng ở vùng khác."""
    return _q8(rng, n, dt)[:2]
