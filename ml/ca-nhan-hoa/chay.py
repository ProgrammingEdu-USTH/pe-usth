"""MỘT LỆNH: sinh người học giả, huấn luyện, đo, và xuất mô hình cho trình duyệt.

    python3 ml/ca-nhan-hoa/chay.py           # khoảng hai phút, ghi ket-qua/ và tệp mô hình của web
    python3 ml/ca-nhan-hoa/chay.py --kiem    # chỉ huấn luyện lại rồi so với tệp đã commit, lệch thì thoát 1

Cùng hạt giống thì ra cùng con số. Không đọc mạng, không đọc dữ liệu người thật.
"""
from __future__ import annotations

import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

from dac_trung import TEN, chua_biet_truc_tiep
from do_luong import ece, khoang, theo_nguoi
from do_thi import COC, DICH, GOC, MANG, MOC, nap
from hoi import DOAN, GIA_BO_NHAM, TRUOT, bai_tren_duong, chon_theo_luat, chon_theo_mo_hinh, hoi
from nguoi_hoc_gia import (ghep, q1_theo_do_thi, q2_nang_luc, q3_do_thi_sai, q4_khai_sai, q6_nguoi_moi, sinh)
from quan_the_doc_lap import q5_tu_hoc
from tran import Tran
from uoc_luong import moi_cach, so_bai_duong

DAY = Path(__file__).resolve().parent
TEP_WEB = GOC / "frontend/src/lib/ho-so/mo-hinh.json"
QUAN_THE = {
    "Q1 theo đồ thị": (q1_theo_do_thi, 21), "Q2 theo năng lực": (q2_nang_luc, 22), "Q3 đồ thị sai": (q3_do_thi_sai, 23),
    "Q4 khai sai": (q4_khai_sai, 24), "Q5 tự học lỗ chỗ": (q5_tu_hoc, 25), "Q6 gần như người mới": (q6_nguoi_moi, 26),
}
CHI_DO = tuple(QUAN_THE)[2:]
NHOM, NGUOI = 30, 40


def tap_huan_luyen(dt, luat_mh=None):
    """Nửa hồ sơ có câu hỏi ngẫu nhiên và lịch sử học, nửa có câu hỏi do bộ chọn đặt, như lúc chạy thật."""
    a = [sinh(q1_theo_do_thi, 1, 40, 60, dt), sinh(q2_nang_luc, 2, 40, 60, dt)]
    if luat_mh is None:
        return ghep(a)
    b = [sinh(q1_theo_do_thi, 3, 20, 60, dt, so_cau=0, co_hoc=0), sinh(q2_nang_luc, 4, 20, 60, dt, so_cau=0, co_hoc=0)]
    for i, q in enumerate(b):
        for so in (2, 5):
            a.append(hoi(q, dt, chon_mo_hinh(luat_mh, q, dt), so, 40 + 10 * i + so))
    return ghep(a)


def chon_mo_hinh(mh, q, dt):
    sb = so_bai_duong(q, dt)
    return lambda q_, dd, dh: chon_theo_mo_hinh(mh, q_, dt, dd, dh, sb)


def huan_luyen(dt):
    tho = moi_cach(dt)[-1].khop(tap_huan_luyen(dt))
    tap = tap_huan_luyen(dt, tho)
    return [c.khop(tap) for c in moi_cach(dt)], tap


def do_mot(ten, cach):
    """Đo mọi cách trên một quần thể, 0, 2, 4, 6 câu hỏi."""
    dt = cach[0].dt
    ham, hat = QUAN_THE[ten]
    goc = sinh(ham, hat, NHOM, NGUOI, dt, so_cau=0, co_hoc=0)
    luat, mh = cach[2], cach[-1]
    if ten in CHI_DO:
        tran = None
    else:
        tran = Tran(dt, ghep([sinh(q1_theo_do_thi, 5, 60, 200, dt, so_cau=0, co_hoc=0),
                              sinh(q2_nang_luc, 6, 60, 200, dt, so_cau=0, co_hoc=0)])).khop(None)
    ra = {}
    for k in (0, 2, 4, 6):
        q = hoi(goc, dt, lambda q_, dd, dh: chon_theo_luat(luat, q_, dt, dd, dh), k, hat)
        tung = {c.ten: (c, q) for c in cach}
        tung["Mô hình tự chọn câu hỏi"] = (mh, hoi(goc, dt, chon_mo_hinh(mh, goc, dt), k, hat))
        if tran and k == 4:
            tung[tran.ten] = (tran, q)
        nen, kq = None, {}
        for t, (c, qq) in tung.items():
            m = bai_tren_duong(qq, dt)
            P = np.clip(c.doan(qq), 0, 1)
            bo = (c.bo_qua(qq) if hasattr(c, "bo_qua") else P > 0.75)[:, dt.cum]
            r = theo_nguoi(P[:, dt.cum], bo, qq.nam_bai, m)
            for g in (1.0, 5.0):
                b = (P > g / (g + 1))[:, dt.cum] if t != "Luật tay (đang chạy)" else bo
                r[f"chi_phi_{int(g)}"] = theo_nguoi(P[:, dt.cum], b, qq.nam_bai, m, g)["chi_phi"]
            if t == "Luật chỉnh mức":
                nen = r
            kq[t] = {a: float(v.mean()) for a, v in r.items()}
            kq[t]["ece"] = ece(P[:, dt.cum][m], qq.nam_bai[m])
            kq[t]["_r"] = r
        for t in kq:
            r = kq[t].pop("_r")
            if t != "Luật chỉnh mức":
                kq[t]["hieu"] = {a: khoang(r[a] - nen[a], goc.nhom) for a in ("brier", "chi_phi", "chi_phi_1", "chi_phi_5")}
        ra[k] = kq
    return ten, float(goc.nam_bai.mean()), ra


def xet(bang, ece_chung):
    """Bốn điều kiện của DAC-TA.md, đo với 4 câu hỏi."""
    lay = lambda t, c="Mô hình": bang[t]["cau"][4][c]
    d1 = [t for t in CHI_DO if lay(t)["hieu"]["brier"][2] < 0]
    d2 = [t for t in CHI_DO if lay(t)["hieu"]["chi_phi"][2] < 0]
    web = "Mô hình tự chọn câu hỏi"
    ti_le = {t: lay(t, web)["bo_nham"] / max(lay(t, web)["duoc_bo"], 1e-9) for t in QUAN_THE}
    d3 = [t for t in QUAN_THE if ti_le[t] <= 0.15 and lay(t, web)["bo_nham"] <= lay(t, "Luật tay (đang chạy)")["bo_nham"]]
    return {
        "1 Brier": {"dat": len(d1) >= 3, "o": d1},
        "2 Chi phí": {"dat": len(d2) >= 3, "o": d2},
        "3 Bỏ nhầm": {"dat": len(d3) == len(QUAN_THE), "o": d3, "ti_le": ti_le},
        "4 ECE hỗn hợp Q1 và Q2": {"dat": ece_chung <= 0.03, "ece": ece_chung},
    }


def ece_hon_hop(mh, dt):
    """Phần để dành sinh giống hệt lúc huấn luyện, khác hạt giống."""
    q = ghep([sinh(q1_theo_do_thi, 51, 30, 40, dt), sinh(q2_nang_luc, 52, 30, 40, dt)])
    m = chua_biet_truc_tiep(q) > 0
    return ece(mh.doan(q)[:, dt.cum][m], q.nam_bai[m])


def xuat_web(mh, dt, dat):
    lam = lambda v: [round(float(x), 4) for x in v]
    return {
        "canhBao": "Mô hình học từ NGƯỜI HỌC GIẢ LẬP, chưa từ người thật. Xem ml/ca-nhan-hoa/README.md.",
        "phienBan": 1, "duocDung": dat, "doThi": dt.dau_van_tay, "bacCau": {"doan": DOAN, "truot": TRUOT, "giaBoNham": GIA_BO_NHAM},
        "mang": list(MANG), "moc": MOC, "dich": {k: list(v) for k, v in DICH.items()}, "coc": COC,
        "heSo": dict(zip(TEN, lam(mh.b))),
    }


def chuoi(o) -> str:
    return json.dumps(o, ensure_ascii=False, indent=1) + "\n"


def main():
    dt = nap()
    if "--kiem" in sys.argv:
        cach, _ = huan_luyen(dt)
        cu = json.loads(TEP_WEB.read_text("utf8"))
        moi = xuat_web(cach[-1], dt, cu["duocDung"])
        lech = max(abs(moi["heSo"][t] - cu["heSo"].get(t, 9e9)) for t in TEN)
        giong = lech <= 2e-3 and moi["doThi"] == cu["doThi"] and set(moi["heSo"]) == set(cu["heSo"])
        print(f"hệ số lệch nhiều nhất {lech:.4f} · đồ thị {'khớp' if moi['doThi'] == cu['doThi'] else 'ĐÃ ĐỔI, cần huấn luyện lại'}")
        sys.exit(0 if giong else 1)

    cach, _ = huan_luyen(dt)
    with ProcessPoolExecutor(4) as ex:
        bang = {t: {"da_nam": n, "cau": r} for t, n, r in ex.map(do_mot, QUAN_THE, [cach] * len(QUAN_THE))}
    dk = xet(bang, ece_hon_hop(cach[-1], dt))
    dat = all(v["dat"] for v in dk.values())
    kq = DAY / "ket-qua"
    kq.mkdir(exist_ok=True)
    (kq / "bang.json").write_text(chuoi({"dieu_kien": dk, "dat": dat, "nhom": NHOM, "nguoi_moi_nhom": NGUOI, "quan_the": bang}), "utf8")
    from bao_cao import viet
    (kq / "bang.md").write_text(viet(bang, dk, dat, cach[-1], CHI_DO), "utf8")
    TEP_WEB.write_text(chuoi(xuat_web(cach[-1], dt, dat)), "utf8")
    from doi_chieu import dung
    (kq / "doi-chieu.json").write_text(json.dumps(dung(cach[-1], dt), ensure_ascii=False) + "\n", "utf8")
    print((kq / "bang.md").read_text("utf8"))


if __name__ == "__main__":
    main()
