"""Quần thể q5: người tự học chắp vá, người học C/C++ ở trường, người học rồi quên, người mới và vài người giỏi.

Người viết tệp này KHÔNG đọc mô hình, đặc tả hay các quần thể q1..q6; chỉ đọc do_thi.py, dạng dữ liệu và cách khai.
Mục đích là thử mô hình trên những người do ai đó khác tưởng tượng ra. Đừng sửa tệp này cho khớp với mô hình.

Mọi con số ở đây ĐẶT BẰNG TAY, CHƯA KHỚP VỚI NGƯỜI THẬT. Mỗi lần gọi bốc lại các tham số chung (tỉ lệ từng kiểu người,
mức quên, mức khai quá...) trong một khoảng, để mô hình không dựa được vào đúng một bộ số.
"""
from __future__ import annotations

import re

import numpy as np

from do_thi import MOC, DoThi
from nguoi_hoc_gia import Khai, khai_khao_sat, sig

KIEU = ("moi", "c-pascal", "tu-hoc", "hoc-roi-quen", "gioi")

# Chuỗi video và khoá ngắn: (tiền tố mã, từ bài, tới bài, phần được dạy, lúc bắt đầu, lúc kết thúc).
# "Lúc" chạy từ 0 tới 1 theo thứ tự của CHUỖI, không theo thứ tự của khoá. Ở chuỗi pandas, Python được vá dần khi vấp.
CHUOI = {
    "python": (("PY", 1, 18, 0.85, 0.0, 1.0),),
    "pandas": (("PD", 1, 24, 0.65, 0.0, 1.0), ("VZ", 1, 8, 0.45, 0.3, 1.0), ("PY", 1, 18, 0.50, 0.0, 0.9),
               ("NP", 1, 8, 0.10, 0.4, 1.0)),
    "sql": (("S", 1, 12, 0.85, 0.0, 0.8), ("S", 13, 18, 0.35, 0.7, 1.0), ("C", 1, 4, 0.35, 0.2, 1.0),
            ("M", 1, 6, 0.25, 0.4, 1.0), ("F", 1, 2, 0.40, 0.0, 0.3)),
    "ml": (("ML", 1, 12, 0.60, 0.0, 1.0), ("PD", 1, 14, 0.40, 0.0, 0.7), ("NP", 1, 16, 0.25, 0.1, 0.9),
           ("VZ", 1, 8, 0.30, 0.1, 0.8), ("PY", 1, 18, 0.50, 0.0, 0.6)),
    "lam-app": (("PY", 1, 18, 0.55, 0.0, 0.7), ("GU", 1, 12, 0.60, 0.2, 1.0)),
}
# Khoá có thầy dạy: (tiền tố, từ bài, tới bài) theo đúng thứ tự dạy.
KHOA_CU = {
    "python": (("PY", 1, 18), ("NP", 1, 4)),
    "python-du-lieu": (("PY", 1, 18), ("NP", 1, 16), ("PD", 1, 16), ("VZ", 1, 8)),
    "csdl": (("F", 1, 2), ("M", 1, 6), ("C", 1, 4), ("S", 1, 12), ("D", 1, 5)),
}


def _bai(dt: DoThi, chu: str, tu: int = 1, toi: int = 999) -> np.ndarray:
    """Chỉ số các bài có đúng tiền tố `chu` ("S" không lấy nhầm "SY") và số bài trong khoảng."""
    r = [i for i, m in enumerate(dt.ma)
         if (k := re.fullmatch(r"([A-Z]+)(\d+)", m)) and k[1] == chu and tu <= int(k[2]) <= toi]
    if not r:  # đồ thị đổi mã bài thì phải báo, đừng lặng lẽ sinh ra người không biết gì
        raise ValueError(f"không có bài {chu}{tu:02d}-{chu}{toi:02d}")
    return np.array(r)


def _moi(rng, n, dt):
    """Người mới hẳn. Đa số chưa biết gì; vài người đã thử một hai bài đầu rồi bỏ."""
    nam = np.zeros((n, dt.L), bool)
    dau = _bai(dt, "PY", 1, 6)
    bo_o = rng.geometric(rng.uniform(0.40, 0.75), n) - 1
    nam[:, dau] = (np.arange(len(dau)) < bo_o[:, None]) & (rng.random((n, len(dau))) < 0.8)
    return nam, nam.copy()


def _c_pascal(rng, n, dt):
    """Đã học C, C++ hoặc Pascal ở trường. Biến, rẽ nhánh, vòng lặp, hàm thì chuyển sang Python được."""
    py = _bai(dt, "PY")
    P = len(py)
    # Một số bài chỉ Python mới có (ví dụ dict, cài môi trường). Tôi không biết là bài nào nên mỗi nhóm bốc lại.
    # Bài đầu và bài cuối (hàm và vòng lặp) thì luôn chuyển được, vì đó đúng là thứ họ đã học.
    rieng = rng.random(P) < rng.uniform(0.15, 0.35)
    rieng[[0, -1]] = False
    de = rng.uniform(1.2, 2.4) - rng.uniform(0.3, 1.5) * np.linspace(0, 1, P) + rng.normal(0, 0.3, P)
    de = np.where(rieng, de - rng.uniform(2.0, 3.5), de)
    # Hai loại người: học cho qua môn, và học chuyên Tin hoặc thi học sinh giỏi. Gộp làm một thì mất nhóm sau.
    suc = rng.normal(0.2, 0.9, n) + 1.5 * (rng.random(n) < rng.uniform(0.15, 0.40))
    nam = np.zeros((n, dt.L), bool)
    nam[:, py] = rng.random((n, P)) < sig(suc[:, None] + de)
    gap = np.zeros((n, dt.L), bool)
    gap[:, py[~rieng]] = True  # các ý này họ đều đã gặp, dù chưa chắc viết được bằng Python
    return nam, gap


def _tu_hoc(rng, n, dt):
    """Xem một tới ba chuỗi video, theo thứ tự của chuỗi, bỏ giữa chừng, và chỉ một phần đọng lại."""
    ten = list(CHUOI)
    p = rng.dirichlet([3.0, 3.0, 3.0, 1.5, 1.5])
    so_chuoi = 1 + rng.binomial(2, rng.uniform(0.15, 0.45), n)
    # Cộng nhiễu Gumbel rồi lấy các mục lớn nhất: bốc không lặp lại, đúng theo tỉ lệ p.
    hang = np.argsort(np.argsort(-(np.log(p) + rng.gumbel(size=(n, len(ten)))), axis=1), axis=1)
    chon = hang < so_chuoi[:, None]
    xem = np.zeros((n, dt.L), bool)
    for c, t in enumerate(ten):
        # Phần lớn mọi người bỏ một chuỗi trước khi xem hết, nên điểm dừng trải rộng quanh giữa chuỗi.
        dung = rng.beta(1.6, rng.uniform(1.0, 2.0), n)
        for chu, tu, toi, day, dau, cuoi in CHUOI[t]:
            b = _bai(dt, chu, tu, toi)
            # Cả nhóm xem cùng vài kênh phổ biến, nên bài nào kênh không dạy thì nhiều người cùng thiếu.
            phu = np.clip(day + rng.normal(0, 0.18, len(b)), 0.02, 0.98)
            # Nhảy cóc giữa các video: mỗi người lệch khỏi thứ tự của chuỗi một chút.
            luc = np.linspace(dau, cuoi, len(b)) + rng.normal(0, 0.12, (n, len(b)))
            xem[:, b] |= chon[:, c, None] & (luc < dung[:, None]) & (rng.random((n, len(b))) < phu)
    # Xem chưa phải là làm được. Người có gõ lại mã thì đọng nhiều hơn người chỉ xem.
    dong = np.clip(rng.uniform(0.50, 0.80) + rng.normal(0, 0.18, n), 0.10, 0.95)
    # Thiếu bài nền làm khó hơn nhưng không chặn hẳn: chép công thức pandas vẫn chạy dù chưa học NumPy.
    can = np.maximum(dt.bao.sum(1), 1)
    du_nen = np.where(dt.bao.any(1), xem.astype(np.float32) @ dt.bao.T / can, 1.0)
    can_nen = rng.uniform(0.0, 0.45)
    nam = xem & (rng.random((n, dt.L)) < dong[:, None] * (1 - can_nen * (1 - du_nen)))
    return nam, xem


def _hoc_roi_quen(rng, n, dt):
    """Học một khoá khoảng một năm trước rồi quên dần; phần dạy về cuối quên nhiều hơn."""
    # Khoá Python đông nhất: chương trình Tin học mới ở lớp 10 và môn nhập môn đại học đều hay dùng Python.
    khoa = rng.choice(len(KHOA_CU), n, p=rng.dirichlet([4.0, 2.0, 2.5]))
    cach = np.clip(rng.gamma(6.0, 1 / 6.0, n), 0.3, 2.5)  # số năm đã trôi qua, quanh một năm
    quen_nen, quen_cuoi, cong = rng.uniform(0.05, 0.20), rng.uniform(0.5, 1.5), rng.uniform(0.8, 2.0)
    suc = rng.normal(rng.uniform(1.0, 2.0), 0.8, n)
    # Quên theo chủ đề, không quên từng bài rời: cả một cụm cùng nhạt đi hoặc cùng còn.
    nhip = rng.lognormal(0, 0.45, (n, dt.U))[:, dt.cum]
    nam = np.zeros((n, dt.L), bool)
    gap = np.zeros((n, dt.L), bool)
    for k, doan in enumerate(KHOA_CU.values()):
        b = np.concatenate([_bai(dt, *d) for d in doan])
        x = np.linspace(0, 1, len(b))
        theo = (khoa == k)[:, None] & (x <= rng.beta(4.0, 1.2, n)[:, None])  # có người nghỉ giữa khoá
        tung_nam = rng.random((n, len(b))) < sig(suc[:, None] - 0.8 * x)
        # Bài đầu được dùng lại ở mọi bài sau nên bền; bài cuối học xong, thi xong là thôi.
        con = np.exp(-cach[:, None] * nhip[:, b] * (quen_nen + quen_cuoi * x**cong))
        gap[:, b] |= theo
        nam[:, b] |= theo & tung_nam & (rng.random((n, len(b))) < con)
    return nam, gap


def _gioi(rng, n, dt):
    """Số ít người giỏi: Python chắc, sâu ở một mảng, các mảng khác biết vừa phải. Không ai biết hết."""
    # Mức nền theo thứ tự MANG: Python nền, Python dữ liệu, Python ứng dụng, CSDL, CSDL nâng cao, học máy.
    nen = np.array([2.8, 0.0, -1.6, 0.0, -2.8, -1.4]) + rng.normal(0, 0.4, 6)
    diem = nen + rng.normal(0.3, 0.7, (n, 1))
    manh = rng.choice([1, 2, 3, 5], n, p=rng.dirichlet([3, 2, 3, 2]))
    diem[np.arange(n), manh] += rng.uniform(1.5, 2.5)
    diem[manh == 3, 4] += 1.2  # người mạnh CSDL thì có đụng vài bài nâng cao
    mang_bai = dt.mang[dt.cum]
    sau = np.zeros(dt.L)
    for m in range(6):
        b = np.flatnonzero(mang_bai == m)
        sau[b] = np.linspace(0, 1, len(b))
    z = diem[:, mang_bai] - rng.uniform(1.0, 2.5) * sau + rng.normal(0, 0.8, (n, dt.U))[:, dt.cum]
    nam = rng.random((n, dt.L)) < sig(z)
    return nam, nam.copy()


def _cach_khai(rng, kieu, nam, gap, dt):
    """Mức khai quá, khai thiếu (n×4) và mức bỏ qua khảo sát (n). Mỗi kiểu người sai theo một cách riêng."""
    n = len(kieu)
    # Người ta khai theo cảm giác "phần này mình gặp rồi", nên cần biết họ đã gặp bao nhiêu bài dẫn tới mốc đó.
    da_gap = np.stack([gap[:, _bai(dt, re.match("[A-Z]+", m)[0], 1, int(re.search(r"\d+", m)[0]))].mean(1)
                       for m in MOC.values()], 1)
    quen_mat = np.minimum(1.0, 2 * da_gap)  # gặp chừng một nửa số bài là đã thấy quen
    # Tính tự tin đi theo người: ai khai quá ở một mốc thì hay khai quá ở các mốc khác.
    tu_tin = rng.beta(2.5, 2.5, (n, 1)) * 2
    qua = np.zeros((n, 4))
    thieu = np.zeros((n, 4))
    bo_qua = np.zeros(n)

    def dat(ten, q, t, b):
        i = kieu == KIEU.index(ten)
        qua[i], thieu[i], bo_qua[i] = np.broadcast_to(q, (n, 4))[i], np.broadcast_to(t, (n, 4))[i], b

    # Người mới biết mình chưa biết. Họ hay bấm "Để sau" vì đọc câu hỏi không hiểu.
    dat("moi", rng.uniform(0.005, 0.04) * tu_tin, rng.uniform(0.2, 0.5), rng.uniform(0.15, 0.40))
    # Người học C: một phần hiểu câu hỏi là "bằng Python" nên không tick, dù làm được. Phần còn lại khai thật.
    # Mốc NumPy, pandas, SQL thì tên lạ hẳn, gần như không ai tick nhầm.
    khong_tick = rng.random((n, 1)) < rng.uniform(0.25, 0.65)
    dat("c-pascal", 0.01 + rng.uniform(0.15, 0.45) * ~khong_tick * quen_mat,
        np.where(khong_tick, rng.uniform(0.75, 0.97), rng.uniform(0.02, 0.10)), rng.uniform(0.05, 0.25))
    # Người tự học: đã xem thì tưởng là làm được. Đây là nhóm khai quá nhiều nhất, và hiếm khi khai thiếu.
    dat("tu-hoc", 0.03 + rng.uniform(0.40, 0.75) * tu_tin * quen_mat, rng.uniform(0.02, 0.12), rng.uniform(0.05, 0.20))
    # Người học rồi quên: có người nhớ là "đã học", có người thấy mình quên sạch nên không dám tick.
    dat("hoc-roi-quen", 0.01 + rng.uniform(0.25, 0.60) * tu_tin * quen_mat,
        rng.uniform(0.15, 0.40) * (2 - tu_tin), rng.uniform(0.05, 0.25))
    # Người giỏi: khiêm tốn nên khai thiếu một chút; thỉnh thoảng tick mốc mới biết sơ qua.
    dat("gioi", 0.02 + rng.uniform(0.05, 0.25) * quen_mat, rng.uniform(0.05, 0.22), rng.uniform(0.05, 0.35))
    return np.clip(qua, 0, 0.95), np.clip(thieu, 0, 0.97), bo_qua


def _sinh(rng, n, dt: DoThi):
    """Như q5_tu_hoc nhưng trả thêm kiểu người, để soát số. Bộ thử mô hình không được dùng cột này."""
    # Người mới và người chỉ biết C chiếm phần đông ở năm nhất, năm hai; người giỏi thì ít.
    kieu = rng.choice(len(KIEU), n, p=rng.dirichlet([6.0, 4.5, 5.0, 3.5, 1.2]))
    nam_bai = np.zeros((n, dt.L), bool)
    gap = np.zeros((n, dt.L), bool)  # đã từng gặp bài đó, dù còn nhớ hay không
    nam_hoc = np.zeros(n, int)
    # Người học rồi quên phải có một năm để quên, nên ít ở năm nhất. Người giỏi cũng cần thời gian.
    ti_le_nam = {"moi": [9, 3, 1, 0.5], "c-pascal": [9, 4, 1, 0.5], "tu-hoc": [4, 5, 2.5, 1],
                 "hoc-roi-quen": [2, 6, 3, 1], "gioi": [2, 4, 3, 2]}
    for k, (ten, ham) in enumerate(zip(KIEU, (_moi, _c_pascal, _tu_hoc, _hoc_roi_quen, _gioi))):
        i = np.flatnonzero(kieu == k)
        nam_bai[i], gap[i] = ham(rng, len(i), dt)
        nam_hoc[i] = 1 + rng.choice(4, len(i), p=rng.dirichlet(ti_le_nam[ten]))
    qua, thieu, bo_qua = _cach_khai(rng, kieu, nam_bai, gap, dt)
    # Mục tiêu học để khai_khao_sat bốc đều: tôi không có căn cứ nào để gán mục tiêu theo kiểu người.
    return nam_bai, khai_khao_sat(rng, nam_bai, nam_hoc, dt, qua, thieu, bo_qua), kieu


def q5_tu_hoc(rng, n, dt: DoThi) -> tuple[np.ndarray, Khai]:
    """Trả về (nam_bai, Khai) của một nhóm n người. Cùng `rng` thì ra cùng kết quả."""
    nam_bai, khai, _ = _sinh(rng, n, dt)
    return nam_bai, khai
