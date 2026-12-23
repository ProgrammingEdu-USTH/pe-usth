"""Chạy lại mọi câu Tkinter của kho lên vàng bằng TKINTER THẬT, so từng chữ với đáp án và phương án sai đã commit.

    xvfb-run -a python scripts/cup/kiem-tk-that.py

Vì sao: lúc dựng kho, các câu này chạy bằng `tk_gia.py` do nhóm viết. Bản đó hiểu sai Tk ở đâu thì câu dạy sai ở đó. Thoát 1 khi có
chỗ lệch hoặc kho không có câu Tkinter nào, 2 khi máy không có Tk.
"""
import json
import os
import re
import sys

DAY = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, DAY)
try:
    import tkinter
    tkinter.Tk().destroy()
except Exception as e:
    print(f'Không đo được: máy này không mở được cửa sổ Tk ({e}). Cần python có tkinter và xvfb-run.')
    sys.exit(2)
import khuon  # noqa: E402

with open(os.path.join(DAY, '..', '..', 'src', 'quizzes', 'cup-bank.json'), encoding='utf-8') as f:
    KHO = json.load(f)['lessons']
chay_goc = khuon._chay


def chay(ma):
    try:
        return chay_goc(ma)
    finally:   # mỗi đoạn mã mở một cửa sổ chính mà không đóng: dọn đi, không thì vài trăm cửa sổ cùng sống
        goc, tkinter._default_root = tkinter._default_root, None
        if goc:
            goc.destroy()


khuon._chay = chay
lech, dem = [], 0
for k in khuon.KHUON:
    if not re.match(r'GU\d', k['ma']):
        continue
    kho = KHO.get(k['ma'], [])
    # Dựng lại cả bộ bằng Tk thật: đáp án, phương án sai lẫn thứ tự đều phải ra y như bản đã commit.
    for i, (that, c) in enumerate(zip(khuon.sinh(k, len(kho)), kho)):
        dem += 1
        if that != c:
            lech.append(f'{k["ma"]} bản {i + 1}\n  Tk thật: {that["options"]} đáp án {that["correct"]}\n  kho:     {c["options"]} đáp án {c["correct"]}')
if not dem:
    lech.append('Kho không có câu Tkinter nào để kiểm.')
print('\n'.join(lech))
print(f'{dem} câu Tkinter, {len(lech)} chỗ lệch.')
sys.exit(1 if lech else 0)
