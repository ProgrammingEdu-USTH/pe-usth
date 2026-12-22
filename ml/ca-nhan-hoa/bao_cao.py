"""Viết bảng kết quả bằng chữ, đặt quần thể tệ nhất lên trước."""
from __future__ import annotations

from dac_trung import TEN

so = lambda x, n=3: f"{x:.{n}f}".replace(".", ",")


def hieu(h, n=3):
    return f"{'+' if h[0] > 0 else ''}{so(h[0], n)} [{so(h[1], n)}; {so(h[2], n)}]"


def viet(bang, dk, dat, mh, chi_do) -> str:
    d = ["# Kết quả đo trên người học GIẢ LẬP", "",
         "Tệp do `chay.py` sinh ra, đừng sửa tay. Không dòng nào ở đây đến từ người thật, và không con số nào ở đây nói rằng sinh",
         "viên học tốt hơn. Cách đo và điều kiện chốt trước ở `../DAC-TA.md`.", "",
         f"**Kết luận theo điều kiện đã chốt: {'mô hình ĐƯỢC dùng thay phần ước lượng của luật' if dat else 'mô hình CHƯA được dùng, web chạy bằng luật'}.**", ""]
    for t, v in dk.items():
        d.append(f"- {t}: {'đạt' if v['dat'] else 'TRƯỢT'}")
    d += ["", "## Mô hình so với luật chỉnh mức, cùng bốn câu hỏi", "",
          "Hiệu số mô hình trừ luật, kèm khoảng tin cậy 95%. Âm là mô hình tốt hơn. Bốn quần thể cuối chưa dùng khi huấn luyện.", "",
          "| Quần thể | Brier | Chi phí 3:1 | Chi phí 1:1 | Chi phí 5:1 |", "|---|---|---|---|---|"]
    thu = sorted(bang, key=lambda t: (t not in chi_do, -bang[t]["cau"][4]["Mô hình"]["hieu"]["chi_phi"][0]))
    for t in thu:
        h = bang[t]["cau"][4]["Mô hình"]["hieu"]
        d.append(f"| {t}{'' if t in chi_do else ' (có trong huấn luyện)'} | {hieu(h['brier'])} | {hieu(h['chi_phi'], 1)} | {hieu(h['chi_phi_1'], 1)} | {hieu(h['chi_phi_5'], 1)} |")
    for t in thu:
        d += ["", f"## {t}", "", f"Trung bình một người nắm {so(100 * bang[t]['da_nam'], 1)}% số bài.", "",
              "| Cách đoán, 4 câu hỏi | Brier | ECE | Được bỏ (bài/người) | Bỏ nhầm | Học thừa | Chi phí 3:1 |", "|---|---|---|---|---|---|---|"]
        for c, r in bang[t]["cau"][4].items():
            d.append(f"| {c} | {so(r['brier'])} | {so(r['ece'])} | {so(r['duoc_bo'], 1)} | {so(r['bo_nham'], 1)} | {so(r['hoc_thua'], 1)} | {so(r['chi_phi'], 1)} |")
    d += ["", "## Thêm câu hỏi thì được gì", "", "Chi phí 3:1 của mô hình tự chọn câu hỏi, theo số câu đã hỏi.", "",
          "| Quần thể | 0 câu | 2 câu | 4 câu | 6 câu |", "|---|---|---|---|---|"]
    for t in thu:
        d.append(f"| {t} | " + " | ".join(so(bang[t]["cau"][k]["Mô hình tự chọn câu hỏi"]["chi_phi"], 1) for k in (0, 2, 4, 6)) + " |")
    d += ["", "## Hệ số", "", "Cộng dồn trên thang log-odds. Hệ số bằng 0 là dữ kiện mà dữ liệu giả lập không ủng hộ đúng dấu.", "",
          "| Dữ kiện | Hệ số |", "|---|---|"]
    d += [f"| `{t}` | {so(b, 2)} |" for t, b in zip(TEN, mh.b)]
    return "\n".join(d) + "\n"
