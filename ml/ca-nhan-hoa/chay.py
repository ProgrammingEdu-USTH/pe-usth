"""MỘT LỆNH: sinh người học giả, dựng mô hình, đo, và xuất mô hình cho trình duyệt.

    python3 ml/ca-nhan-hoa/chay.py           # khoảng một phút rưỡi, ghi ket-qua/ và tệp mô hình của web
    python3 ml/ca-nhan-hoa/chay.py --kiem    # vài giây: chỉ dựng lại mô hình rồi so với tệp đã commit, lệch thì thoát 1

Cùng hạt giống thì ra cùng con số. Không đọc mạng, không đọc dữ liệu người thật.
"""
from __future__ import annotations

import base64
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

from dac_trung import chua_biet_truc_tiep
from do_luong import ece, khoang, theo_nguoi
from do_thi import COC, DICH, GOC, MOC, nap
from hoi import bai_tren_duong, chon_theo_luat, hoi
from kho_mau import ESS_TOI_THIEU, KhoMau
from nguoi_hoc_gia import (ghep, q1_theo_do_thi, q2_nang_luc, q3_do_thi_sai, q4_khai_sai, q6_nguoi_moi, rong, sinh)
from quan_the_doc_lap import q5_tu_hoc
from quan_the_doc_lap_2 import q7_sau_ky_mot, q8_nhieu_nganh
from quan_the_doc_lap_3 import q9_tra_loi_cau_tha, q10_khoang_cach_lon
from quan_the_doc_lap_4 import q11_nam_hai_ba, q12_lop_thu_that
from quan_the_doc_lap_5 import q13_nho_ai_viet_ma, q14_chuyen_ngon_ngu
from uoc_luong import HoiQuy, LuatChinhMuc, LuatCoKiem, LuatTay, TiLeChung, so_bai_duong

DAY = Path(__file__).resolve().parent
VONG = 3
TEP_WEB = GOC / "frontend/src/lib/ho-so/mo-hinh.json"
QUAN_THE = {
    "Q1 theo đồ thị": (q1_theo_do_thi, 21), "Q2 theo năng lực": (q2_nang_luc, 22), "Q3 đồ thị sai": (q3_do_thi_sai, 23),
    "Q4 khai sai": (q4_khai_sai, 24), "Q5 tự học lỗ chỗ": (q5_tu_hoc, 25), "Q6 gần như người mới": (q6_nguoi_moi, 26),
    "Q7 sau kỳ một": (q7_sau_ky_mot, 27), "Q8 nhiều ngành": (q8_nhieu_nganh, 28),
    "Q9 trả lời cẩu thả": (q9_tra_loi_cau_tha, 29), "Q10 khoảng cách lớn": (q10_khoang_cach_lon, 30),
    "Q11 năm hai, năm ba": (q11_nam_hai_ba, 31), "Q12 lớp thử thật": (q12_lop_thu_that, 32),
    "Q13 nhờ AI viết mã": (q13_nho_ai_viet_ma, 33), "Q14 chuyển ngôn ngữ": (q14_chuyen_ngon_ngu, 34),
}
DA_THAY, CHI_DO = tuple(QUAN_THE)[:10], tuple(QUAN_THE)[10:]
NHOM, NGUOI = 30, 30
SO_CAU, CHINH = (0, 3, 5, 8), 5
WEB = "Kho người mẫu, tự chọn câu hỏi"
MO_HINH, MUC, KIEM, KHAI = KhoMau.ten, LuatChinhMuc.ten, LuatCoKiem.ten, LuatTay.ten


def tron(dt, hat, nhom, nguoi, **kw):
    """Hỗn hợp mười quần thể đã thấy; Q1 và Q2 ở bản trải rộng và chiếm phần lớn."""
    ds = []
    for t in DA_THAY:
        ham, h = QUAN_THE[t]
        hai = ham in (q1_theo_do_thi, q2_nang_luc)
        ds.append(sinh(rong(ham) if hai else ham, hat + h, nhom * (2 if hai else 1), nguoi * (2 if hai else 1), dt, **kw))
        # Kiểu trả lời riêng của Q9 không thuộc về người mẫu: mô hình có phần "nhờ trả lời hộ" riêng.
        ds[-1].doan = ds[-1].truot = None
    return ds


def huan_luyen(dt):
    """Trả mọi cách đoán, mô hình đứng cuối."""
    tap = ghep(tron(dt, 700, 25, 20))
    kho = tron(dt, 500, 50, 20, so_cau=0, co_hoc=0)
    return [*(c(dt).khop(tap) for c in (TiLeChung, LuatTay, LuatChinhMuc, LuatCoKiem, HoiQuy)),
            KhoMau(dt, ten="Kho người mẫu không biết đồ thị").khop(tap, kho[1]), KhoMau(dt).khop(tap, ghep(kho))]


def do_mot(ten, cach):
    dt = cach[0].dt
    ham, hat = QUAN_THE[ten]
    goc = sinh(ham, hat, NHOM, NGUOI, dt, so_cau=0, co_hoc=0)
    if ham is q9_tra_loi_cau_tha:  # Q9 khai mức đoán trúng cho câu chọn đáp án; câu phải gõ thì đoán bừa gần như không trúng
        goc.doan = np.where(goc.doan <= 0.5, 0.15 * goc.doan, goc.doan)
    luat, mh, sb = cach[3], cach[-1], so_bai_duong(goc, dt)
    theo_luat = hoi(goc, dt, lambda q, dd, dh: chon_theo_luat(luat, q, dt, dd, dh), SO_CAU, hat)
    theo_mh = hoi(goc, dt, lambda q, dd, dh: mh.chon_cau(q, dd, dh, sb), SO_CAU, hat)
    ra = {}
    for k in SO_CAU:
        kq, rieng = {}, {}
        for t, c, q in [(c.ten, c, theo_luat[k]) for c in cach] + [(WEB, mh, theo_mh[k])]:
            m, P = bai_tren_duong(q, dt), np.clip(c.doan(q), 0, 1)[:, dt.cum]
            r = theo_nguoi(P, c.bo_qua(q)[:, dt.cum], q.nam_bai, m)
            for g in (1.0, 5.0):
                r[f"chi_phi_{int(g)}"] = theo_nguoi(P, c.bo_qua(q, g)[:, dt.cum], q.nam_bai, m, g)["chi_phi"]
            rieng[t] = r
            kq[t] = {a: float(v.mean()) for a, v in r.items()} | {"ece": ece(P[m], q.nam_bai[m])}
        manh = min((MUC, KIEM), key=lambda t: kq[t]["chi_phi"])
        kq[WEB]["so_voi"] = manh
        for t in kq:
            doi = MUC if t != WEB else manh
            if t != doi:
                kq[t]["hieu"] = {a: khoang(rieng[t][a] - rieng[doi][a], goc.nhom) for a in ("brier", "chi_phi", "chi_phi_1", "chi_phi_5")}
        ra[k] = kq
    return ten, float(goc.nam_bai.mean()), ra


def xet(bang, ece_chung):
    """Bốn điều kiện của DAC-TA.md, mục Vòng 2."""
    lay = lambda t, c: bang[t]["cau"][CHINH][c]
    d1 = [t for t in CHI_DO if lay(t, MO_HINH)["hieu"]["brier"][2] < 0]
    d2 = [t for t in CHI_DO if lay(t, WEB)["hieu"]["chi_phi"][2] < 0]
    te = [t for t in CHI_DO if lay(t, WEB)["hieu"]["chi_phi"][1] > 0]
    ti_le = {t: lay(t, WEB)["bo_nham"] / max(lay(t, WEB)["duoc_bo"], 1e-9) for t in bang}
    tb = sum(ti_le[t] for t in CHI_DO) / len(CHI_DO)
    d3 = [t for t in CHI_DO if ti_le[t] <= 0.25 and lay(t, WEB)["bo_nham"] < lay(t, KIEM)["bo_nham"]]
    return {
        "1 Brier": {"dat": len(d1) >= 3, "o": d1},
        "2 Chi phí như lúc chạy thật": {"dat": len(d2) >= 3 and not te, "o": d2, "te_hon": te},
        "3 Bỏ nhầm": {"dat": len(d3) == len(CHI_DO) and tb <= 0.15, "o": d3, "trung_binh": tb, "ti_le": ti_le},
        "4 ECE trên hỗn hợp đã học": {"dat": ece_chung <= 0.03, "ece": ece_chung},
    }


def ece_hon_hop(mh, dt):
    """Phần để dành sinh giống hệt lúc học, khác hạt giống."""
    q = ghep(tron(dt, 900, 25, 20))
    m = chua_biet_truc_tiep(q) > 0
    return ece(mh.doan(q)[:, dt.cum][m], q.nam_bai[m])


def xuat_web(mh, dt, dat):
    lam = lambda v: [round(float(x), 4) for x in np.ravel(v)]
    return {
        "canhBao": "Học từ NGƯỜI HỌC GIẢ LẬP, chưa từ người thật. Xem ml/ca-nhan-hoa/README.md.",
        "phienBan": VONG, "duocDung": dat, "doThi": dt.dau_van_tay, "coc": COC, "moc": MOC, "dich": {k: list(v) for k, v in DICH.items()},
        "nguongBo": 0.75, "nhoHo": mh.NHO_HO, "dungKhiNho": mh.DUNG_KHI_NHO, "giaBoNham": 3, "essToiThieu": ESS_TOI_THIEU, "lechNam": mh.LECH_NAM,
        "baiKhi": lam(mh.bai_khi), "pDung": {k: lam(v) for k, v in mh.p_dung.items()}, "pKhai": [lam(v) for v in mh.p_khai],
        "soMau": len(mh.mau), "soCum": dt.U, "nam": "".join(map(str, mh.nam)), "soLan": mh.so_lan.tolist(),
        "mau": base64.b64encode(np.packbits(mh.mau, axis=1).tobytes()).decode(),
    }


def chuoi(o) -> str:
    return json.dumps(o, ensure_ascii=False, indent=1) + "\n"


def gon(o) -> str:
    """Mỗi khoá một dòng: đọc được trong diff mà không thành hai nghìn dòng."""
    return "{\n" + ",\n".join(f" {json.dumps(k)}: {json.dumps(v, ensure_ascii=False, separators=(',', ':'))}" for k, v in o.items()) + "\n}\n"


def main():
    dt = nap()
    cach = huan_luyen(dt)
    if "--kiem" in sys.argv:
        cu = json.loads(TEP_WEB.read_text("utf8"))
        moi = json.loads(gon(xuat_web(cach[-1], dt, cu.get("duocDung"))))
        lech = [k for k in moi if moi[k] != cu.get(k)]
        print("tệp mô hình của web khớp mã và đồ thị" if not lech else f"LỆCH ở: {', '.join(lech)}. Chạy lại chay.py rồi đọc bảng mới.")
        sys.exit(1 if lech else 0)

    with ProcessPoolExecutor(4) as ex:
        bang = {t: {"da_nam": n, "cau": r} for t, n, r in ex.map(do_mot, QUAN_THE, [cach] * len(QUAN_THE))}
    dk = xet(bang, ece_hon_hop(cach[-1], dt))
    dat = all(v["dat"] for v in dk.values())
    kq = DAY / "ket-qua"
    (kq / "bang.json").write_text(chuoi({"vong": VONG, "dieu_kien": dk, "dat": dat, "nhom": NHOM, "nguoi_moi_nhom": NGUOI, "quan_the": bang}), "utf8")
    from bao_cao import viet
    (kq / "bang.md").write_text(viet(bang, dk, dat, cach[-1]), "utf8")
    TEP_WEB.write_text(gon(xuat_web(cach[-1], dt, dat)), "utf8")
    from doi_chieu import dung
    (kq / "doi-chieu.json").write_text(json.dumps(dung(cach[-1], dt), ensure_ascii=False) + "\n", "utf8")
    print((kq / "bang.md").read_text("utf8"))


if __name__ == "__main__":
    main()
