"""Một lệnh: nạp bài làm thật, đo bốn cách đoán trên những người chưa từng thấy, rồi nói mô hình có được thay luật không.

    python3 -I ml/bai-lam-that/chay.py                 tải ProgFeed (lần đầu cần mạng), ghi ket-qua/
    python3 -I ml/bai-lam-that/chay.py --hoc           chỉ xem tập học, KHÔNG mở tập thử
    python3 -I ml/bai-lam-that/chay.py --kiem          chạy lại và so với bảng đã commit
    python3 -I ml/bai-lam-that/chay.py --tep t.csv --nguoi-hoc-pe     bài làm của người học PE đã đồng ý
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path

DAY = Path(__file__).resolve().parent
sys.path.insert(0, str(DAY))

import numpy as np  # noqa: E402

import mo_hinh as M  # noqa: E402
import thuoc as D  # noqa: E402
from nap import nap  # noqa: E402

SO_NGUOI_THU = 100
MUOI = "pe-t8-"  # chốt trước: đổi chuỗi này là đổi người trong tập thử


def chia(bo):
    """Tập thử chọn bằng mã băm của mã người, nên không phụ thuộc thứ tự dòng và không chọn lại được cho đẹp."""
    thu_tu = sorted(range(len(bo.nguoi)), key=lambda i: hashlib.sha256((MUOI + bo.nguoi[i]).encode()).hexdigest())
    so_thu = min(SO_NGUOI_THU, len(thu_tu) // 2)
    return [bo.chuoi[i] for i in thu_tu[so_thu:]], [bo.chuoi[i] for i in thu_tu[:so_thu]]


def do_mot_lan(hoc, thu, phan):
    P, W = {}, {}
    for k in M.CACH:
        P[k], W[k] = M.hoc_roi_doan(k, hoc, thu, phan)
    return P, W, M.dung(thu), np.array([x.cau for q in thu for x in q]), np.repeat(np.arange(len(thu)), [len(q) for q in thu])


def xem_tap_hoc(hoc, phan, luot=8):
    """Kiểm chéo 5 phần theo người, chỉ trong tập học. Dùng để chọn mô hình ứng viên."""
    gop = {k: [] for k in M.CACH}
    for r in range(luot):
        o = np.random.default_rng(r).permutation(len(hoc))
        for f in range(5):
            a, b = [hoc[i] for i in o[np.arange(len(o)) % 5 != f]], [hoc[i] for i in o[np.arange(len(o)) % 5 == f]]
            P, _, y, cau, _ = do_mot_lan(a, b, phan)
            for k, p in P.items():
                gop[k].append([t(p, y, cau) for t in D.THUOC.values()])
    return {k: dict(zip(D.THUOC, np.mean(v, 0).round(4).tolist())) for k, v in gop.items()}


def chon_ba_cau(hoc, thu, phan, sau=10, lay=3):
    """Dừng ở lượt nộp đầu tiên sau `sau` lần làm, chỉ biết tới đó, chọn `lay` câu còn lại nên luyện nhất: bao nhiêu phần trăm
    là câu người đó sẽ sai thật?"""
    ra = {k: [] for k in [*M.CACH, "chon-bua"]}
    lua, dau = [], []
    for q in thu:
        cat = next((i for i, _ in M.theo_luot(q) if i >= sau), len(q))
        if len(q) - cat >= 2 * lay:
            # Đặt mọi câu còn lại vào cùng một lượt: chúng không nhìn thấy kết quả của nhau.
            lua.append(q[:cat] + [x._replace(luc=q[cat].luc) for x in q[cat:]])
            dau.append(cat)
    for k in M.CACH:
        p = M.hoc_roi_doan(k, hoc, lua, phan)[0]
        i = 0
        for q, cat in zip(lua, dau):
            sai = np.array([1 - x.dung for x in q[cat:]])
            ra[k].append(sai[np.argsort(p[i + cat:i + len(q)], kind="stable")[:lay]].mean())
            if k == "elo":
                ra["chon-bua"].append(sai.mean())
            i += len(q)
    return {k: round(float(np.mean(v)), 3) for k, v in ra.items()}, len(lua)


def ket_luan(kq, la_pe: bool) -> dict:
    """Điều kiện chốt trước ở DAC-TA.md. Trả từng điều đạt hay trượt, và câu cuối."""
    def hon(voi):
        h = kq["hieu"][voi]
        return {"trong từng câu": h["auc_trong_cau"]["khoang"][0] > 0, "log loss": h["log_loss"]["khoang"][1] < 0}

    # Phải hơn ở CẢ HAI thước. Ghi từng thước ra, vì hơn ở một thước mà dòng chỉ nói "trượt" thì người đọc tưởng bảng tự cãi nhau.
    def dong(ten, voi):
        return f"Hơn {ten} ở cả hai thước, khoảng tin cậy không chứa 0 (" + ", ".join(f"{t}: {'có' if v else 'chưa'}" for t, v in hon(voi).items()) + ")"

    dk = {
        dong("Elo", "elo"): all(hon("elo").values()),
        dong("luật của PE", "luat-pe"): all(hon("luat-pe").values()),
        "Nói 70% thì đúng khoảng 70% (ECE không quá 0,05)": kq["cach"]["ung-vien"]["ece"] <= 0.05,
        "Người học PE đã đồng ý, ít nhất 100 người, trung vị 20 lần làm": la_pe and kq["so_nguoi"] >= 100 and kq["trung_vi_lan"] >= 20,
    }
    return {"dieu_kien": dk, "duoc_thay_luat": all(dk.values())}


def chay(bo, la_pe):
    hoc, thu = chia(bo)
    P, W, y, cau, chu = do_mot_lan(hoc, thu, bo.phan)
    lai = D.lay_lai(P, y, cau, chu)
    kq = {
        "du_lieu": bo.ten, "nguoi_hoc_pe": la_pe, "so_nguoi": len(bo.nguoi), "nguoi_hoc": len(hoc), "nguoi_thu": len(thu),
        "so_cau": len(bo.phan), "so_phan": len(set(bo.phan)), "so_lan": sum(map(len, bo.chuoi)), "lan_thu": len(y),
        "trung_vi_lan": float(np.median([len(q) for q in bo.chuoi])),
        "ti_le_dung": round(float(np.mean(np.concatenate([[x.dung for x in q] for q in bo.chuoi]))), 3),
        "cach": {k: {**{t: {"so": round(f(p, y, cau), 4), "khoang": [round(v, 4) for v in D.khoang(lai[k][t])]} for t, f in D.THUOC.items()},
                     "ece": round(D.ece(p, y), 4), "he_so": W[k].round(3).tolist()} for k, p in P.items()},
        "hieu": {v: {t: {"so": round(f(P["ung-vien"], y, cau) - f(P[v], y, cau), 4),
                         "khoang": [round(x, 4) for x in D.khoang(lai["ung-vien"][t] - lai[v][t])]} for t, f in D.THUOC.items()}
                 for v in M.CACH if v != "ung-vien"},
    }
    kq["ba_cau"], kq["nguoi_ba_cau"] = chon_ba_cau(hoc, thu, bo.phan)
    kq["ket_luan"] = ket_luan(kq, la_pe)
    return kq


def so(x, n=3):
    return f"{x:.{n}f}".replace(".", ",")


def bang(kq) -> str:
    o = lambda d, n=3: f"{so(d['so'], n)} ({so(d['khoang'][0], n)} tới {so(d['khoang'][1], n)})"  # noqa: E731
    loi = [
        "<!-- Sinh bởi chay.py. Đừng sửa tay. -->",
        "# Đoán lần làm đầu trên bài làm thật",
        "",
        f"Dữ liệu: {kq['du_lieu']}. {'Người học PE đã đồng ý.' if kq['nguoi_hoc_pe'] else 'KHÔNG phải người học PE.'} "
        f"{kq['so_nguoi']} người, {kq['so_cau']} câu, {kq['so_lan']} lần làm đầu, {so(kq['ti_le_dung'] * 100, 1)}% đúng ngay.",
        f"Học trên {kq['nguoi_hoc']} người, đo một lần trên {kq['nguoi_thu']} người khác ({kq['lan_thu']} lần làm).",
        "",
        "| Cách đoán | Trong từng câu | AUC chung | Log loss (thấp hơn là tốt) | ECE |",
        "|---|---|---|---|---|",
        *(f"| {M.TEN[k]} | {o(v['auc_trong_cau'])} | {o(v['auc'])} | {o(v['log_loss'])} | {so(v['ece'])} |" for k, v in kq["cach"].items()),
        "",
        "\"Trong từng câu\" so những người cùng làm một câu, nên 0,5 nghĩa là không biết gì về người học. Trong ngoặc là khoảng tin",
        "cậy 95%, lấy mẫu lại theo người.",
        "",
        "| Mô hình ứng viên trừ đi | Trong từng câu | Log loss |",
        "|---|---|---|",
        *(f"| {M.TEN[k]} | {o(v['auc_trong_cau'], 4)} | {o(v['log_loss'], 4)} |" for k, v in kq["hieu"].items()),
        "",
        f"## Chọn 3 câu nên luyện, sau 10 lần làm đầu ({kq['nguoi_ba_cau']} người)",
        "",
        "| Cách chọn | Trong 3 câu chọn ra, tỉ lệ câu người đó sai thật |",
        "|---|---|",
        *(f"| {M.TEN.get(k, 'Chọn bừa')} | {so(v * 100, 1)}% |" for k, v in kq["ba_cau"].items()),
        "",
        "Elo và mô hình ứng viên luôn chọn đúng danh sách của độ khó: sức của một người cộng đều vào mọi câu nên không đổi thứ tự.",
        "Chúng nói được người học HỢP MỨC KHÓ NÀO, không nói được nên luyện CÂU NÀO.",
        "",
        "## Có được thay luật trên web không",
        "",
        *(f"- {'ĐẠT' if v else 'TRƯỢT'}: {k}." for k, v in kq["ket_luan"]["dieu_kien"].items()),
        "",
        "**" + ("ĐƯỢC thay, sau khi người có thẩm quyền duyệt." if kq["ket_luan"]["duoc_thay_luat"] else "KHÔNG. Web tiếp tục chạy bằng luật.") + "**",
        "",
    ]
    return "\n".join(loi)


def main() -> int:
    a = argparse.ArgumentParser()
    a.add_argument("--tep")
    a.add_argument("--nguoi-hoc-pe", action="store_true")
    a.add_argument("--hoc", action="store_true")
    a.add_argument("--kiem", action="store_true")
    c = a.parse_args()
    if c.nguoi_hoc_pe and not c.tep:
        a.error("--nguoi-hoc-pe cần --tep: ProgFeed là sinh viên một trường ở Mỹ")
    bo = nap(c.tep)
    if c.hoc:
        print(json.dumps(xem_tap_hoc(chia(bo)[0], bo.phan), ensure_ascii=False, indent=1))
        return 0
    kq = chay(bo, c.nguoi_hoc_pe)
    chu = bang(kq)
    print(chu)
    if c.tep:  # số của người học PE không tự ghi vào repo công khai
        return 0
    if c.kiem:
        khop = (DAY / "ket-qua" / "bang.md").read_text("utf-8") == chu
        print("Khớp bảng đã commit." if khop else "LỆCH bảng đã commit.")
        return 0 if khop else 1
    (DAY / "ket-qua" / "bang.md").write_text(chu, "utf-8")
    (DAY / "ket-qua" / "bang.json").write_text(json.dumps(kq, ensure_ascii=False, indent=1) + "\n", "utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
