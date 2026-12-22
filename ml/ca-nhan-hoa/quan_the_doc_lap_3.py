"""Hai quần thể người học GIẢ LẬP viết riêng để thử mô hình đúng một lần.

Mọi con số ở đây đặt bằng tay, chưa khớp với người thật. Chúng là phỏng đoán của người viết về sinh viên, không phải số đo.
Người viết chưa đọc mô hình, đặc tả, kết quả hay các quần thể trước. Người viết chỉ đọc `do_thi.py`, và trong `nguoi_hoc_gia.py`
chỉ đọc `Khai`, `QuanThe`, `sig`, `khai_khao_sat`, `nam_hoc`, `tra_loi`. Chưa đọc nội dung bài: chỉ biết mã bài và thứ tự.

  · q9_tra_loi_cau_tha: kiến thức bình thường của năm một, năm hai, nhưng cách trả lời câu hỏi thì lộn xộn.
  · q10_khoang_cach_lon: phần lớn chưa biết gì, một nhóm nhỏ biết rất nhiều, cộng vài người biết lệch hoặc đã quên.

Kiến thức dựng theo cách một người thật học: học từng khối bài từ đầu, dừng ở một chỗ, nghỉ vài buổi nên có đoạn hổng.
Mỗi loại người có một bảng ghi khối nào họ từng đụng tới và học sâu tới đâu.
"""
from __future__ import annotations

import numpy as np

from do_thi import MOC, DoThi
from nguoi_hoc_gia import Khai, khai_khao_sat, sig

# Khối bài: người ta học theo khối (một môn, một thư viện), không học lẻ từng bài.
KHOI = {
    "py": ("PY",), "np": ("NP",), "pd": ("PD",), "vz": ("VZ",), "tong_hop": ("EX", "RD", "TH"),
    "sy": ("SY",), "ct": ("CT", "RC"), "gu": ("GU",),
    "db_nen": ("F", "M", "C"), "sql": ("S",), "db_sau": ("D", "A", "B", "I", "Q", "T", "P", "O", "Z"), "ad": ("AD", "USTH"),
    "ml": ("ML",),
}
# Khối cùng nhóm thì đụng tới theo thứ tự: ai từng học pandas thì thường đã qua NumPy, ai học SQL thì đã qua phần mở đầu.
NHOM = {"py": 0, "np": 1, "pd": 1, "vz": 1, "tong_hop": 1, "ml": 1, "sy": 2, "ct": 2, "gu": 3, "db_nen": 4, "sql": 4, "db_sau": 4, "ad": 4}

# ---- Bảng kiến thức. Mỗi ô: (tỉ lệ từng đụng tới, học sâu ít nhất, học sâu nhiều nhất).
# Độ sâu là phần của khối đã học tính từ đầu khối; trên 1 nghĩa là học hết và chắc cả bài cuối.
# "nen": thiếu bài nền thì khó nắm bài sau tới mức nào (0 = không ảnh hưởng). "hong": tỉ lệ bài mở đầu một đoạn hổng ba bài.
LOP_THUONG = {
    # Năm một đang học dở môn Python đầu tiên. Khoảng một phần mười chưa viết dòng nào. Ít người tự học thêm thư viện.
    "nam-1": dict(py=(0.90, 0.15, 0.85), np=(0.08, 0.05, 0.35), pd=(0.05, 0.05, 0.25), vz=(0.03, 0.05, 0.20), gu=(0.07, 0.10, 0.50),
                  sy=(0.06, 0.05, 0.20), db_nen=(0.07, 0.20, 0.70), sql=(0.05, 0.10, 0.40), nen=(1.0, 2.0), hong=(0.010, 0.040)),
    # Năm hai đã qua môn Python nên khoảng một nửa viết được hàm và vòng lặp cho chắc. Họ thường đang học cơ sở dữ liệu, một số bắt đầu NumPy và pandas. Có bài tập lớn làm giao diện.
    "nam-2": dict(py=(0.99, 0.70, 1.35), np=(0.50, 0.15, 0.80), pd=(0.36, 0.10, 0.60), vz=(0.24, 0.05, 0.40), tong_hop=(0.08, 0.05, 0.30),
                  ml=(0.07, 0.05, 0.25), sy=(0.25, 0.05, 0.35), ct=(0.05, 0.05, 0.25), gu=(0.15, 0.20, 0.80), db_nen=(0.62, 0.50, 1.20),
                  sql=(0.56, 0.25, 0.95), db_sau=(0.28, 0.03, 0.30), ad=(0.05, 0.02, 0.12), nen=(1.0, 2.0), hong=(0.010, 0.040)),
    # Học lại: năm ba, năm bốn nhưng Python vẫn yếu. Họ từng ngồi nhiều môn hơn nên biết rải rác, hổng nhiều.
    "hoc-lai": dict(py=(1.00, 0.45, 1.00), np=(0.45, 0.10, 0.55), pd=(0.35, 0.05, 0.45), vz=(0.25, 0.05, 0.35), ml=(0.15, 0.05, 0.25),
                    sy=(0.35, 0.05, 0.40), ct=(0.12, 0.05, 0.25), gu=(0.12, 0.10, 0.60), db_nen=(0.75, 0.40, 1.00), sql=(0.70, 0.20, 0.80),
                    db_sau=(0.45, 0.05, 0.40), ad=(0.20, 0.02, 0.20), nen=(0.6, 1.4), hong=(0.030, 0.070)),
}
LOP_HAI_DAU = {
    # Chưa từng lập trình. Vài người đã mở web xem mấy bài đầu, nên biết một mẩu Python rất ngắn.
    "moi-tinh": dict(py=(0.35, 0.03, 0.25), db_nen=(0.03, 0.03, 0.20), nen=(1.0, 2.0), hong=(0.010, 0.040)),
    # Thi lập trình: Python cơ bản rất chắc. Thư viện dữ liệu và SQL thì hầu như chưa cần tới bao giờ.
    "thi-lap-trinh": dict(py=(1.00, 1.05, 1.45), np=(0.35, 0.05, 0.35), pd=(0.12, 0.03, 0.20), ml=(0.10, 0.05, 0.25), sy=(0.60, 0.15, 0.60),
                          ct=(0.30, 0.05, 0.35), db_nen=(0.35, 0.20, 0.70), sql=(0.30, 0.10, 0.50), db_sau=(0.10, 0.03, 0.15),
                          nen=(0.3, 0.9), hong=(0.002, 0.012)),
    # Đi làm phân tích dữ liệu: pandas, biểu đồ và SQL dùng hằng ngày. Hệ thống, đồng thời, giao diện thì không dùng.
    "di-lam": dict(py=(1.00, 0.80, 1.25), np=(1.00, 0.45, 0.95), pd=(1.00, 0.75, 1.25), vz=(0.95, 0.60, 1.10), tong_hop=(0.90, 0.50, 1.10),
                   ml=(0.50, 0.08, 0.45), sy=(0.45, 0.05, 0.30), ct=(0.08, 0.03, 0.15), gu=(0.05, 0.05, 0.30), db_nen=(1.00, 0.60, 1.20),
                   sql=(1.00, 0.85, 1.35), db_sau=(0.85, 0.08, 0.45), ad=(0.40, 0.02, 0.22), nen=(0.1, 0.5), hong=(0.005, 0.025)),
    # Học lại sau thời gian nghỉ: đã qua gần hết chương trình nên biết rộng, không sâu đều.
    "quay-lai": dict(py=(1.00, 0.95, 1.35), np=(0.95, 0.55, 1.05), pd=(0.90, 0.45, 1.05), vz=(0.85, 0.30, 0.90), tong_hop=(0.70, 0.20, 0.80),
                     ml=(0.65, 0.15, 0.70), sy=(0.90, 0.35, 0.95), ct=(0.75, 0.15, 0.75), gu=(0.50, 0.25, 0.95), db_nen=(1.00, 0.90, 1.35),
                     sql=(1.00, 0.80, 1.25), db_sau=(0.95, 0.35, 1.00), ad=(0.75, 0.15, 0.75), nen=(0.3, 0.9), hong=(0.010, 0.030)),
    # Học đã lâu rồi bỏ: nhớ ý chính của Python và SQL nhưng hổng nhiều. Hồi đó chưa dạy pandas nên phần này trống.
    "da-quen": dict(py=(0.95, 0.40, 1.00), np=(0.05, 0.03, 0.20), sy=(0.30, 0.05, 0.25), gu=(0.10, 0.10, 0.50), db_nen=(0.75, 0.45, 1.05),
                    sql=(0.70, 0.35, 0.90), db_sau=(0.45, 0.05, 0.40), ad=(0.05, 0.02, 0.10), nen=(0.3, 1.0), hong=(0.060, 0.130)),
    # Chỉ viết truy vấn: SQL tốt nhờ công việc hay môn học, Python gần như không.
    "chi-sql": dict(py=(0.30, 0.03, 0.25), db_nen=(1.00, 0.40, 1.00), sql=(1.00, 0.75, 1.25), db_sau=(0.60, 0.05, 0.35), ad=(0.25, 0.02, 0.15),
                    nen=(0.1, 0.5), hong=(0.010, 0.040)),
    # Học bằng cách chép notebook: làm được pandas, biểu đồ, chạy được mô hình, nhưng nền Python thủng và không biết SQL.
    "chep-notebook": dict(py=(1.00, 0.30, 0.80), np=(0.85, 0.10, 0.55), pd=(0.95, 0.35, 0.95), vz=(0.85, 0.20, 0.80), tong_hop=(0.50, 0.05, 0.40),
                          ml=(0.55, 0.08, 0.45), db_nen=(0.10, 0.10, 0.50), sql=(0.08, 0.05, 0.30), nen=(0.1, 0.4), hong=(0.030, 0.070)),
}

# ---- Cách trả lời câu hỏi (q9).
CACH = ("binh-thuong", "bam-bua", "voi", "hoi-ho", "can-than")


def _chon(rng, trong_so: np.ndarray) -> np.ndarray:
    """Mỗi hàng một bộ trọng số, rút một cột."""
    tich = np.cumsum(trong_so, 1)
    return (rng.random((len(tich), 1)) * tich[:, -1:] >= tich).sum(1)


def _kien_thuc(rng, loai: np.ndarray, bang: dict, suc: np.ndarray, dt: DoThi) -> np.ndarray:
    """Ma trận n×L. `loai` là chỉ số hàng của `bang`; `suc` trong 0..1 là mức chăm và nhanh của từng người."""
    n, L = len(loai), dt.L
    tien_to = np.array([m.rstrip("0123456789") for m in dt.ma])
    p = np.zeros((n, L))
    # Lớp nào cũng có bài cả lớp cùng vướng hoặc cùng dễ, tuỳ thầy cô dạy kỹ phần nào.
    lech_bai = rng.normal(0, rng.uniform(0.3, 0.9), L)
    # Ranh giới "biết" và "chưa biết" trong một khối rõ hay nhoè tuỳ người: học theo giáo trình thì rõ, học nhảy cóc thì nhoè.
    doc = rng.uniform(6, 16, n)
    dung_toi = rng.random((n, 5))
    khoang = {c: np.array([bang[t].get(c, (0.0, 0.0, 0.0)) for t in bang]) for c in KHOI}
    for ten, cac_ma in KHOI.items():
        bai = np.flatnonzero(np.isin(tien_to, cac_ma))
        # Mỗi lớp đi nhanh chậm khác nhau, và số người từng đụng tới một khối cũng khác nhau.
        ti_le = khoang[ten][:, 0] * rng.uniform(0.75, 1.15, len(bang))
        nhanh = rng.uniform(-0.08, 0.08, len(bang))
        thap, cao = khoang[ten][loai, 1], khoang[ten][loai, 2]
        # Người chăm thì thường học sâu ở mọi khối, nhưng sở thích từng khối vẫn khác, nên trộn hai phần.
        w = rng.uniform(0.4, 0.7)
        sau = thap + (cao - thap) * (w * suc + (1 - w) * rng.random(n)) + nhanh[loai]
        co = (dung_toi[:, NHOM[ten]] < ti_le[loai]) & (sau > 0)
        vi_tri = (np.arange(len(bai)) + 0.5) / len(bai)
        p[:, bai] = co[:, None] * sig(doc[:, None] * (sau[:, None] - vi_tri) + lech_bai[bai])
    biet = rng.random((n, L)) < p

    # Đoạn hổng dài ba bài: nghỉ một hai buổi, hoặc quên cả một chủ đề, chứ ít khi quên đúng một bài lẻ.
    hong = np.array([bang[t]["hong"] for t in bang])[loai]
    dau = rng.random((n, L)) < rng.uniform(hong[:, 0], hong[:, 1])[:, None]
    lo = dau.copy()
    lo[:, 1:] |= dau[:, :-1]
    lo[:, 2:] |= dau[:, :-2]
    biet &= ~lo

    # Thiếu bài nền thì khó nắm bài sau, nhưng không phải không thể: người đi làm hay chép mẫu vẫn làm được bài sau.
    nen = np.array([bang[t]["nen"] for t in bang])[loai]
    so_nen = dt.bao.sum(1)
    co_nen = np.where(so_nen > 0, (biet.astype(np.float32) @ dt.bao.T) / np.maximum(so_nen, 1), 1.0)
    return biet & (rng.random((n, L)) < np.clip(co_nen, 0, 1) ** rng.uniform(nen[:, 0], nen[:, 1])[:, None])


def _gan_toi_moc(nam_bai: np.ndarray, dt: DoThi) -> np.ndarray:
    """n×4: đã nắm bao nhiêu phần bài nền của từng mốc. Gần tới mốc thì dễ tưởng mình làm được."""
    moc = [dt.so(m) for m in MOC.values()]
    b = dt.bao[moc]
    return (nam_bai.astype(np.float32) @ b.T) / np.maximum(b.sum(1), 1)


def _q9(rng, n: int, dt: DoThi):
    # Lớp đại cương: năm một đông nhất, rồi năm hai, một ít người học lại.
    ti_le = np.array([rng.uniform(0.45, 0.62), rng.uniform(0.28, 0.45), rng.uniform(0.04, 0.12)])
    loai = _chon(rng, np.tile(ti_le, (n, 1)))
    suc = rng.random(n)
    nam_bai = _kien_thuc(rng, loai, LOP_THUONG, suc, dt)
    nam = np.where(loai == 2, rng.choice([3, 4], n, p=[0.7, 0.3]), loai + 1)

    # Cách trả lời. Trả lời nghiêm túc vẫn là nhóm đông nhất, vì phần lớn sinh viên không cố phá bài kiểm tra.
    goc = np.array([rng.uniform(0.26, 0.42), rng.uniform(0.09, 0.20), rng.uniform(0.12, 0.24), rng.uniform(0.16, 0.32), rng.uniform(0.09, 0.20)])
    # Người học yếu hay bấm bừa và hỏi hộ hơn một chút, người chăm hay cẩn thận hơn một chút. Không tách bạch: có người giỏi mà lười.
    nghieng = rng.uniform(0.3, 0.9) * np.array([0.2, -1.0, -0.2, -0.8, 0.8])
    cach = _chon(rng, goc * np.exp((suc[:, None] - 0.5) * 2 * nghieng))

    u = rng.random
    mo = rng.uniform(0.23, 0.33)  # đoán mò câu bốn lựa chọn: một phần tư, cộng chút nhờ loại được phương án vô lý
    # Bình thường: loại trừ được một hai phương án, đôi khi đọc sót đề.
    doan = mo + rng.uniform(-0.08, 0.10, n)
    truot = rng.uniform(0.04, 0.14, n)
    # Bấm bừa: phần lớn số câu không đọc đề, nên biết hay không thì kết quả cũng gần như tung xúc xắc.
    bua = rng.uniform(0.50, 0.95, n)
    doan = np.where(cach == 1, bua * 0.25 + (1 - bua) * mo + 0.03 * u(n), doan)
    truot = np.where(cach == 1, bua * 0.74 + (1 - bua) * 0.10, truot)
    # Vội: có đọc nhưng lướt, nên biết bài mà vẫn sai nhiều. Chưa biết thì chọn đại câu thấy quen mắt.
    doan = np.where(cach == 2, mo + rng.uniform(-0.06, 0.08, n), doan)
    truot = np.where(cach == 2, rng.uniform(0.17, 0.42, n), truot)
    # Hỏi chatbot hoặc bạn: hỏi phần lớn số câu chứ không phải mọi câu. Chatbot trả lời câu cơ bản đúng khoảng chín phần mười.
    hoi = rng.beta(rng.uniform(4, 7), 2, n)
    may_dung = rng.uniform(0.86, 0.96)
    doan = np.where(cach == 3, hoi * may_dung + (1 - hoi) * mo, doan)
    truot = np.where(cach == 3, hoi * (1 - may_dung) * 0.7 + (1 - hoi) * 0.10, truot)
    # Cẩn thận: chưa học thì bấm "Em chưa học phần này" nên hầu như không đúng nhờ may. Đôi khi biết mà không chắc nên cũng bấm vậy.
    doan = np.where(cach == 4, rng.uniform(0.01, 0.07, n), doan)
    truot = np.where(cach == 4, rng.uniform(0.05, 0.18, n), truot)

    # Khảo sát, phần người trả lời thật lòng: ai gần tới mốc thì dễ nhận là làm được rồi.
    # Người hay hỏi hộ còn nhận cả thứ mình "đã làm" bằng chatbot. Người cẩn thận thì khai ít hơn mức mình có.
    nhan_qua = rng.uniform(0.01, 0.05) + rng.uniform(0.15, 0.40) * _gan_toi_moc(nam_bai, dt) ** 2
    nhan_qua = nhan_qua + ((cach == 3) * rng.uniform(0.08, 0.22) - (cach == 4) * 0.05)[:, None]
    nhan_thieu = rng.uniform(0.06, 0.18) + (cach == 4) * rng.uniform(0.08, 0.20)
    # Bỏ qua khảo sát: người bấm bừa và người vội bỏ qua nhiều hơn vì muốn vào bài ngay.
    bo_qua = rng.uniform(0.08, 0.22) + np.array([0.0, 0.15, 0.08, 0.0, -0.04])[cach]
    khai = khai_khao_sat(rng, nam_bai, nam, dt, np.clip(nhan_qua, 0, 1), nhan_thieu[:, None], bo_qua)
    # Tích hết: để trông giỏi hoặc để mau xong, hay gặp nhất ở người bấm bừa.
    # Để trống: không đọc, hoặc ngại nhận, nên cả người biết cũng để trống.
    tich_het = rng.uniform(0.05, 0.12) * np.array([0.7, 2.6, 1.2, 1.3, 0.2])[cach]
    de_trong = rng.uniform(0.07, 0.15) * np.array([0.8, 1.6, 1.4, 0.8, 0.9])[cach]
    r = u(n)
    khai.moc[(r < tich_het) & khai.da_hoi] = True
    khai.moc[(r >= tich_het) & (r < tich_het + de_trong)] = False
    # Một phần người bấm bừa chọn năm học cũng bừa.
    bua_nam = (cach == 1) & khai.da_hoi & (u(n) < 0.3)
    khai.nam[bua_nam] = rng.integers(1, 5, int(bua_nam.sum()))
    return nam_bai, khai, {"doan": np.clip(doan, 0.01, 0.97), "truot": np.clip(truot, 0.01, 0.95)}, loai, cach


def q9_tra_loi_cau_tha(rng, n: int, dt: DoThi) -> tuple[np.ndarray, Khai, dict[str, np.ndarray]]:
    """Lớp năm một, năm hai có kiến thức bình thường nhưng trả lời cẩu thả, bấm bừa, hỏi hộ, hoặc quá cẩn thận.

    Mọi con số đặt bằng tay, chưa khớp với người thật; người viết chưa đọc mô hình.
    `doan`: xác suất đúng khi chưa nắm bài. `truot`: xác suất sai khi đã nắm bài.
    """
    return _q9(rng, n, dt)[:3]


def _q10(rng, n: int, dt: DoThi):
    # Người mới tinh chiếm hơn nửa lớp. Người giỏi ít hơn hẳn. Không có nhóm ở giữa: đó là điểm của lớp này.
    moi, gioi, lech = rng.uniform(0.55, 0.72), rng.uniform(0.10, 0.20), rng.uniform(0.13, 0.26)
    # Trong nhóm giỏi, ở trường đại học thì dân thi lập trình và người quay lại học hay gặp hơn người đã đi làm.
    chia_gioi, chia_lech = rng.dirichlet([8, 5, 7]), rng.dirichlet([8, 5, 7])
    loai = _chon(rng, np.tile(np.concatenate([[moi], gioi * chia_gioi, lech * chia_lech]), (n, 1)))
    nam_bai = _kien_thuc(rng, loai, LOP_HAI_DAU, rng.random(n), dt)

    # Năm học: người mới chủ yếu năm một, có người ngành khác học muộn. Người đi làm chọn năm bốn vì không có ô nào hợp hơn.
    nam = 1 + _chon(rng, np.array([
        [0.72, 0.16, 0.08, 0.04],  # mới tinh
        [0.45, 0.35, 0.15, 0.05],  # thi lập trình
        [0.00, 0.05, 0.20, 0.75],  # đi làm
        [0.00, 0.20, 0.45, 0.35],  # quay lại
        [0.10, 0.20, 0.35, 0.35],  # đã quên
        [0.10, 0.35, 0.35, 0.20],  # chỉ SQL
        [0.20, 0.40, 0.25, 0.15],  # chép notebook
    ])[loai])

    # Nhận quá, theo thứ tự hàm/vòng lặp, NumPy, pandas, SQL.
    # Người mới hầu như không nhận gì, trừ vài người từng học Pascal hay Scratch ở phổ thông nên nhận hàm và vòng lặp.
    # Người đã quên nhận thứ hồi xưa làm được. Người chép notebook tưởng đã biết NumPy và pandas vì mã chạy ra kết quả.
    qua = np.array([
        [0.06, 0.01, 0.01, 0.02],
        [0.10, 0.03, 0.02, 0.04],
        [0.10, 0.08, 0.05, 0.03],
        [0.15, 0.12, 0.10, 0.10],
        [0.50, 0.04, 0.03, 0.45],
        [0.05, 0.02, 0.03, 0.12],
        [0.35, 0.28, 0.35, 0.04],
    ])[loai] * rng.uniform(0.7, 1.3, 4)
    qua = qua + rng.uniform(0.05, 0.20) * _gan_toi_moc(nam_bai, dt) ** 2
    # Nhận thiếu: dân thi lập trình và người quay lại hay khiêm tốn, người đi làm thì nói rõ việc mình làm.
    thieu = np.array([0.20, 0.08, 0.05, 0.12, 0.15, 0.10, 0.10])[loai] * rng.uniform(0.6, 1.6)
    # Người mới hay bấm "Để sau" vì thấy câu hỏi toàn từ lạ. Người giỏi muốn được bỏ qua bài dễ nên chịu khó khai.
    bo_qua = np.array([0.24, 0.10, 0.08, 0.12, 0.18, 0.14, 0.14])[loai] * rng.uniform(0.6, 1.4)
    khai = khai_khao_sat(rng, nam_bai, nam, dt, np.clip(qua, 0, 1), np.clip(thieu, 0, 1)[:, None], bo_qua)
    return nam_bai, khai, loai


def q10_khoang_cach_lon(rng, n: int, dt: DoThi) -> tuple[np.ndarray, Khai]:
    """Lớp có hai đầu: đông người chưa biết gì, ít người biết nhiều, gần như không có ai ở giữa, cộng vài người biết lệch.

    Mọi con số đặt bằng tay, chưa khớp với người thật; người viết chưa đọc mô hình.
    """
    return _q10(rng, n, dt)[:2]
