"""Viết bảng kết quả bằng chữ, đặt quần thể khó nhất lên trước."""
from __future__ import annotations

so = lambda x, n=3: f"{x:.{n}f}".replace(".", ",")


def hieu(h, n=3):
    return f"{'+' if h[0] > 0 else ''}{so(h[0], n)} [{so(h[1], n)}; {so(h[2], n)}]"


def viet(bang, dk, dat, mh) -> str:
    from chay import CHI_DO, CHINH, MO_HINH, SO_CAU, WEB
    lay = lambda t, c, k=CHINH: bang[t]["cau"][k][c]
    d = ["# Kết quả đo trên người học GIẢ LẬP, vòng 3", "",
         "Tệp do `chay.py` sinh ra, đừng sửa tay. Không dòng nào ở đây đến từ người thật, và không con số nào ở đây nói rằng sinh",
         "viên học tốt hơn. Cách đo và điều kiện chốt trước ở `../DAC-TA.md`. Hai vòng trước, mô hình đều trượt, ở `vong-1/` và `vong-2/`.", "",
         f"**Kết luận theo điều kiện đã chốt: {'mô hình ĐƯỢC dùng thay phần ước lượng của luật' if dat else 'mô hình CHƯA được dùng, web chạy bằng luật và không tự bảo bỏ bài nào'}.**", ""]
    d += [f"- {t}: {'đạt' if v['dat'] else 'TRƯỢT'}" + (f" ({', '.join(v['o']) or 'không quần thể nào'})" if "o" in v else f" ({so(v['ece'])})") for t, v in dk.items()]
    thu = sorted(bang, key=lambda t: (t not in CHI_DO, -lay(t, WEB)["hieu"]["chi_phi"][0]))
    d += ["", f"## Như lúc chạy thật, {CHINH} câu hỏi", "",
          "Luật hỏi theo cách của luật, mô hình tự chọn câu hỏi. Hiệu số là mô hình trừ luật tốt hơn trong hai luật, kèm khoảng tin cậy",
          "95%; âm là mô hình tốt hơn. Chi phí 3:1 nghĩa là bỏ nhầm một bài chưa nắm tệ bằng ba lần học thừa một bài đã nắm.", "",
          "| Quần thể | So với | Chi phí 3:1 | Chi phí 1:1 | Chi phí 5:1 | Được bỏ (bài/người) | Trong đó bỏ nhầm |", "|---|---|---|---|---|---|---|"]
    for t in thu:
        r = lay(t, WEB)
        d.append(f"| {t}{'' if t in CHI_DO else ' (đã thấy khi chỉnh)'} | {r['so_voi']} | {hieu(r['hieu']['chi_phi'], 1)} | {hieu(r['hieu']['chi_phi_1'], 1)} | "
                 f"{hieu(r['hieu']['chi_phi_5'], 1)} | {so(r['duoc_bo'], 1)} | {so(100 * r['bo_nham'] / max(r['duoc_bo'], 1e-9), 0)}% |")
    d += ["", "## Cùng năm câu hỏi, chỉ so phần đoán", "", "Hiệu số Brier, mô hình trừ luật chỉnh mức.", "", "| Quần thể | Brier |", "|---|---|"]
    d += [f"| {t} | {hieu(lay(t, MO_HINH)['hieu']['brier'])} |" for t in thu]
    for t in thu:
        d += ["", f"## {t}", "", f"Trung bình một người nắm {so(100 * bang[t]['da_nam'], 1)}% số bài.", "",
              "| Cách đoán | Brier | ECE | Được bỏ | Bỏ nhầm | Học thừa | Chi phí 3:1 |", "|---|---|---|---|---|---|---|"]
        for c, r in bang[t]["cau"][CHINH].items():
            d.append(f"| {c} | {so(r['brier'])} | {so(r['ece'])} | {so(r['duoc_bo'], 1)} | {so(r['bo_nham'], 1)} | {so(r['hoc_thua'], 1)} | {so(r['chi_phi'], 1)} |")
    d += ["", "## Hỏi thêm thì được gì", "", "Chi phí 3:1 của mô hình tự chọn câu hỏi, theo số câu đã hỏi.", "",
          "| Quần thể | " + " | ".join(f"{k} câu" for k in SO_CAU) + " |", "|---|" + "---|" * len(SO_CAU)]
    d += [f"| {t} | " + " | ".join(so(lay(t, WEB, k)["chi_phi"], 1) for k in SO_CAU) + " |" for t in thu]
    phan = lambda v: " / ".join(f"{so(100 * x, 0)}%" for x in v)
    d += ["", "## Mô hình học được gì", "", f"{len(mh.mau)} người mẫu khác nhau. Mỗi ô là tỉ lệ khi CHƯA nắm / khi ĐÃ nắm cụm.", "",
          "| Dữ kiện | Tỉ lệ |", "|---|---|", f"| Tự gõ đúng kết quả đoạn mã | {phan(mh.p_dung['ma'])} |",
          f"| Chọn đúng đáp án | {phan(mh.p_dung['tl'])} |", f"| Làm đúng ngay lần đầu khi học bài | {phan(mh.p_dung['hoc'])} |"]
    from do_thi import MOC
    d += [f"| Khai đã làm được việc `{m}` | {phan(p)} |" for m, p in zip(MOC, mh.p_khai)]
    return "\n".join(d) + "\n"
