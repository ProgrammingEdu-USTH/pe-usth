"""python3 -I ml/bai-lam-that/thu_nghiem.py : các ca kiểm của phép đo, không cần mạng."""
import csv
import random
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np  # noqa: E402

import chay as C  # noqa: E402
import mo_hinh as M  # noqa: E402
import nap as N  # noqa: E402
import thuoc as D  # noqa: E402


def dong_gia(so_nguoi=80, so_cau=12, hat=1):
    """Bài làm bịa, chỉ để thử mã: người thứ i giỏi dần, câu khó dần, mỗi lượt nộp hai câu."""
    r = random.Random(hat)
    ra = []
    for n in range(so_nguoi):
        for c in range(so_cau):
            luc = f"2027-01-{c // 2 + 1:02d}"
            for lan in range(4):
                dung = int(r.random() < 0.35 + n / so_nguoi / 2 - c / 60 + lan / 5)
                ra.append((f"n{n:03d}", f"c{c:02d}", c // 3, f"{luc}-{lan}", dung))
                if dung:
                    break
    return ra


BO = N.gom("bịa", dong_gia())
P0 = M.do_kho(BO.chuoi, len(BO.phan))


class PhepDo(unittest.TestCase):
    def test_du_kien_khong_nhin_thay_tuong_lai_hay_cau_nop_cung_luc(self):
        q = BO.chuoi[7]
        for i, x in enumerate(q):
            sua = [y if j < i and y.luc < x.luc else y._replace(dung=1 - y.dung, so_sai=y.so_sai + 5) for j, y in enumerate(q)]
            for k in M.CACH:
                a, b = (M.dac_trung(k, [z], P0, BO.phan)[i] for z in (q, sua))
                np.testing.assert_allclose(a, b, err_msg=f"{k}, câu {i}")

    def test_so_lan_sai_chi_tinh_khi_da_thoi_sua_cau_do(self):
        q = [N.Lan("1", 0, 0, 4, "9"), N.Lan("2", 1, 1, 0, "2"), N.Lan("9z", 2, 1, 0, "9z")]
        self.assertEqual(M.sua_lau(q, P0, BO.phan)[1], 0)
        self.assertGreater(M.sua_lau(q, P0, BO.phan)[2], 0)

    def test_auc_khop_cach_dem_tung_cap(self):
        r = np.random.default_rng(0)
        p, y = r.integers(0, 6, 60) / 6, r.integers(0, 2, 60)
        cap = [(a > b) + (a == b) / 2 for a in p[y == 1] for b in p[y == 0]]
        self.assertAlmostEqual(D.auc(p, y), float(np.mean(cap)))
        self.assertAlmostEqual(D.auc_trong_cau(p, y, np.zeros(60)), float(np.mean(cap)))

    def test_chi_biet_do_kho_thi_trong_tung_cau_la_mot_nua(self):
        hoc, thu = C.chia(BO)
        P, _, y, cau, _ = C.do_mot_lan(hoc, thu, BO.phan)
        self.assertEqual(D.auc_trong_cau(P["do-kho"], y, cau), 0.5)
        self.assertGreater(D.auc_trong_cau(P["elo"], y, cau), 0.5)

    def test_tap_thu_khong_doi_theo_thu_tu_dong_va_khong_trung_tap_hoc(self):
        d = dong_gia()
        random.Random(3).shuffle(d)
        hoc, thu = C.chia(BO)
        self.assertEqual((hoc, thu), C.chia(N.gom("bịa", d)))
        self.assertEqual(len(hoc) + len(thu), len(BO.nguoi))


class DieuKien(unittest.TestCase):
    dep = {
        "hieu": {v: {"log_loss": {"khoang": [-0.2, -0.1]}, "auc_trong_cau": {"khoang": [0.1, 0.2]}} for v in ("elo", "luat-pe")},
        "cach": {"ung-vien": {"ece": 0.01}}, "so_nguoi": 214, "trung_vi_lan": 28.0,
    }

    def test_khong_phai_nguoi_hoc_pe_thi_khong_bao_gio_duoc_thay(self):
        self.assertFalse(C.ket_luan(self.dep, False)["duoc_thay_luat"])
        self.assertTrue(C.ket_luan(self.dep, True)["duoc_thay_luat"])

    def test_thieu_mot_dieu_la_khong(self):
        for sua in (
            {"so_nguoi": 99}, {"trung_vi_lan": 19.0}, {"cach": {"ung-vien": {"ece": 0.06}}},
            {"hieu": {**self.dep["hieu"], "elo": {"log_loss": {"khoang": [-0.2, 0.001]}, "auc_trong_cau": {"khoang": [0.1, 0.2]}}}},
            {"hieu": {**self.dep["hieu"], "luat-pe": {"log_loss": {"khoang": [-0.2, -0.1]}, "auc_trong_cau": {"khoang": [-0.1, 0.2]}}}},
        ):
            self.assertFalse(C.ket_luan({**self.dep, **sua}, True)["duoc_thay_luat"], sua)


class NapTep(unittest.TestCase):
    def test_tep_theo_mau_cua_pe_ra_dung_bo_du_lieu(self):
        with tempfile.TemporaryDirectory() as d:
            t = Path(d) / "bai-lam.csv"
            with t.open("w", newline="", encoding="utf-8") as f:
                w = csv.writer(f)
                w.writerow(N.COT_PE)
                w.writerows(dong_gia())
            self.assertEqual(N.nap(str(t))[1:], BO[1:])
            t.write_text("nguoi,cau\n1,2\n", "utf-8")
            with self.assertRaisesRegex(SystemExit, "thiếu cột phan, luc, dung"):
                N.nap(str(t))

    def test_du_lieu_khac_ban_ghim_thi_dung_lai(self):
        cu = N.CHO
        with tempfile.TemporaryDirectory() as d:
            N.CHO = Path(d) / "x.csv"
            N.CHO.write_text("khác")
            try:
                with self.assertRaisesRegex(SystemExit, "khác bản đã ghim"):
                    N.tai_progfeed()
            finally:
                N.CHO = cu


if __name__ == "__main__":
    unittest.main()
