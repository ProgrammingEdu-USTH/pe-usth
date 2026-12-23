"""Chạy lại mọi câu Tkinter của kho lên vàng bằng TKINTER THẬT, so từng chữ với đáp án và phương án sai đã commit.

    xvfb-run -a python scripts/cup/kiem-tk-that.py

Vì sao: lúc dựng kho, các câu này chạy bằng `tk_gia.py` do nhóm viết. Bản đó hiểu sai Tk ở đâu thì câu dạy sai ở đó. Thoát 1 khi có
chỗ lệch hoặc kho không có câu Tkinter nào, 2 khi máy không có Tk.
"""
import json
import os
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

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
CAU_TK = [k for k in khuon.KHUON if re.match(r'GU\d', k['ma'])]
chay_goc = khuon._chay
da_chay = {}   # mã có hẹn giờ -> kết quả bằng Tk thật


def chay_truoc():
    """Mã có hẹn giờ ngồi chờ vài giây mỗi lượt, nên chạy trước các đoạn đó song song, mỗi đoạn một tiến trình Tk thật.

    `tk_gia.py` ở đây chỉ để biết sẽ có những đoạn mã nào; đoạn nào nó đoán sót thì `chay` tự chạy bằng Tk thật.
    """
    ds = []

    def ghi(ma):
        ds.append(ma)
        return chay_goc(ma)

    import tk_gia
    sys.modules['tkinter'], khuon._chay = tk_gia, ghi
    try:
        for k in CAU_TK:
            if '.after(' in k['nguon']:
                khuon.sinh(k, len(KHO.get(k['ma'], [])))
    finally:
        sys.modules['tkinter'], khuon._chay = tkinter, chay_goc

    def mot(ma):
        return subprocess.run([sys.executable, '-c', ma], capture_output=True, text=True, encoding='utf-8', check=True, timeout=60).stdout.rstrip('\n')

    with ThreadPoolExecutor(16) as nhom:
        da_chay.update(zip(ds, nhom.map(mot, ds)))


def chay(ma):
    if ma in da_chay:
        return da_chay[ma]
    try:
        return chay_goc(ma)
    finally:   # mỗi đoạn mã mở một cửa sổ chính mà không đóng: dọn đi, không thì vài trăm cửa sổ cùng sống
        goc, tkinter._default_root = tkinter._default_root, None
        if goc:
            goc.destroy()


chay_truoc()
khuon._chay = chay
lech, dem = [], 0
for k in CAU_TK:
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
