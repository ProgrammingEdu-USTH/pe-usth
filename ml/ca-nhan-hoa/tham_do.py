"""THĂM DÒ sau vòng 3, để chọn cách hỏi của web. Không phải phép thử chốt trước: cả 14 quần thể đều đã mở.

    python3 ml/ca-nhan-hoa/tham_do.py     # khoảng hai phút, ghi ket-qua/tham-do.md

A. Trả lời đúng ở một phần thì nắm được bao nhiêu bài của phần đó? B. Hỏi theo thứ tự nào thì hiểu người học nhanh nhất?
"""
from __future__ import annotations

from concurrent.futures import ProcessPoolExecutor

import numpy as np

from bao_cao import so
from chay import DAY, QUAN_THE, huan_luyen
from do_luong import khoang
from do_thi import DICH, nap
from hoi import KHOANG, chon_theo_luat, hoi
from nguoi_hoc_gia import MUC_TIEU, sinh, tra_loi
from quan_the_doc_lap_3 import q9_tra_loi_cau_tha
from uoc_luong import so_bai_duong

KIEU_KIEM = {"1 câu": (1, 1), "2 câu, đúng cả 2": (2, 2), "3 câu, đúng cả 3": (3, 3), "5 câu, đúng 4": (5, 4)}
CACH_HOI = ("Lần lượt từ đầu", "Việc đã khai trước", "Giữa phần chưa rõ", "Ngẫu nhiên", "Mô hình chọn")


def nguoi(ten, lech, dt):
    ham, h = QUAN_THE[ten]
    q = sinh(ham, h + lech, 20, 30, dt, so_cau=0, co_hoc=0)
    if ham is q9_tra_loi_cau_tha:
        q.doan = np.where(q.doan <= 0.5, 0.15 * q.doan, q.doan)
    return q, h


def ca_phan(ten, dt):
    """{kiểu kiểm: tỉ lệ bài CHƯA nắm trong các phần đã qua}. Câu hỏi trải đều trong phần, luôn có bài cuối."""
    q, _ = nguoi(ten, 5000, dt)
    rng = np.random.default_rng(1)
    doan, truot = (rng.uniform(*k, q.nhom.max() + 1)[q.nhom] for k in KHOANG["ma"])
    dung = tra_loi(rng, q.nam_bai, (doan if q.doan is None else q.doan)[:, None], (truot if q.truot is None else q.truot)[:, None])
    ra = {}
    for kieu, (k, can) in KIEU_KIEM.items():
        bai = nham = 0
        for i, m in enumerate(MUC_TIEU):
            hang, duong = q.khai.muc_tieu == i, dt.duong(m)
            for u in range(dt.U):
                ls = np.where((dt.cum == u) & duong)[0]
                if len(ls) < 2:
                    continue
                hoi_o = sorted({ls[round((j + 1) * len(ls) / k) - 1] for j in range(k)})
                qua = dung[np.ix_(hang, hoi_o)].sum(1) >= max(1, int(np.ceil(can / k * len(hoi_o))))
                nam = q.nam_bai[np.ix_(hang, ls)][qua].astype(bool)
                bai, nham = bai + nam.size, nham + (~nam).sum()
        ra[kieu] = nham / max(bai, 1)
    return ra


def thu_tu(ten, cach):
    """Brier trên mọi bài của lộ trình sau 5 câu, cùng một cách đoán (luật chỉnh mức), theo từng cách chọn câu hỏi."""
    dt = cach[0].dt
    goc, h = nguoi(ten, 7000, dt)
    muc, kiem, mh = cach[2], cach[3], cach[-1]
    sb, rng = so_bai_duong(goc, dt), np.random.default_rng(5)

    def lay(dd, da_hoi, chon):
        ra = np.full(len(dd), -1)
        for i in range(len(dd)):
            con = np.where((dd[i] >= 0) & ~da_hoi[i])[0]
            if len(con):
                ra[i] = chon(i, con)
        return ra

    def giua(q, dd, dh):
        th = kiem.truong_hop(q)
        def chon(i, con):
            mo = [u for u in con if th[i, u] >= 4] or list(con)
            return mo[len(mo) // 2]
        return lay(dd, dh, chon)

    chon = dict(zip(CACH_HOI, (
        lambda q, dd, dh: lay(dd, dh, lambda i, con: con[0]), lambda q, dd, dh: chon_theo_luat(kiem, q, dt, dd, dh), giua,
        lambda q, dd, dh: lay(dd, dh, lambda i, con: rng.choice(con)), lambda q, dd, dh: mh.chon_cau(q, dd, dh, sb))))
    duong = np.stack([dt.duong(m) for m in DICH])[goc.khai.muc_tieu]
    loi = {}
    for t, c in chon.items():
        P = np.clip(muc.doan(hoi(goc, dt, c, 5, h)), 0, 1)[:, dt.cum]
        loi[t] = (((P - goc.nam_bai) ** 2) * duong).sum(1) / duong.sum(1)
    return {t: float(v.mean()) for t, v in loi.items()}, khoang(loi[CACH_HOI[-1]] - loi[CACH_HOI[0]], goc.nhom)


def mot(ten, cach):
    return ten, ca_phan(ten, cach[0].dt), *thu_tu(ten, cach)


def main():
    cach = huan_luyen(nap())
    with ProcessPoolExecutor(4) as ex:
        kq = list(ex.map(mot, QUAN_THE, [cach] * len(QUAN_THE)))
    d = ["# Thăm dò sau vòng 3 (người học GIẢ LẬP)", "",
         "Tệp do `tham_do.py` sinh ra. Đây là thăm dò để chọn cách hỏi của web, không phải phép thử chốt trước: cả 14 quần thể đều đã mở.", "",
         "## A. Trả lời đúng thì đã nắm cả phần chưa?", "",
         "Phần trăm bài CHƯA nắm trong những phần mà người học đã qua. Trên 25% thì cho bỏ cả phần không còn lợi (tỉ lệ 3:1).", "",
         "| Quần thể | " + " | ".join(KIEU_KIEM) + " |", "|---|" + "---|" * len(KIEU_KIEM)]
    d += [f"| {t} | " + " | ".join(f"{so(100 * v, 0)}%" for v in a.values()) + " |" for t, a, *_ in kq]
    d += ["", "## B. Hỏi theo thứ tự nào?", "", "Brier sau 5 câu, cùng một cách đoán (luật chỉnh mức), thấp hơn là hiểu đúng hơn. Cột cuối: mô hình trừ hỏi lần lượt.", "",
          "| Quần thể | " + " | ".join(CACH_HOI) + " | Hiệu |", "|---|" + "---|" * (len(CACH_HOI) + 1)]
    d += [f"| {t} | " + " | ".join(so(b[c]) for c in CACH_HOI) + f" | {'+' if h[0] > 0 else ''}{so(h[0], 4)} [{so(h[1], 4)}; {so(h[2], 4)}] |" for t, _, b, h in kq]
    (DAY / "ket-qua/tham-do.md").write_text("\n".join(d) + "\n", "utf8")
    print("\n".join(d))


if __name__ == "__main__":
    main()
