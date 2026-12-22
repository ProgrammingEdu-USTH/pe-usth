"""Đổi ảnh PNG vừa dựng sang WebP cho trang web: python webp.py <thư mục .png> <thư mục ra>. Ảnh nào chưa dựng thì bỏ qua."""

import os
import sys

from PIL import Image

VAO, RA = sys.argv[1:3]
# tên PNG: (chất lượng, [(hậu tố, bề rộng)]). Bề rộng phủ màn 1440–1920 ở mật độ 1,25 và điện thoại ở mật độ 3.
CANH = {
    'ke-mt': (84, [('', 2400), ('-1600', 1600)]),
    'bia-mt': (84, [('', 2400), ('-1600', 1600)]),
    'ke-dt': (84, [('', 1190)]),
    'bia-dt': (84, [('', 1190)]),
    'ban': (84, [('', 1920), ('-900', 900)]),
}
KHOA = ('python', 'sql', 'database-advanced', 'machine-learning')
SACH = {
    **{f'mo-{k}': (80, [('', 1600)]) for k in KHOA},
    **{f'sach-{k}': (74, [('', 900)]) for k in KHOA},
    **{f'vang-{k}': (74, [('', 900)]) for k in KHOA},
}
# Bìa nhỏ trên kệ: thu xuống thì sợi vải mịn hơn nên cần chất lượng cao hơn bản 900.
SACH_NHO = {f'sach-{k}': (80, [('-640', 640), ('-420', 420)]) for k in KHOA}

os.makedirs(RA, exist_ok=True)
for ten, (q, co) in [*CANH.items(), *SACH.items(), *SACH_NHO.items()]:
    tep = os.path.join(VAO, f'{ten}.png')
    if not os.path.exists(tep):
        continue
    # Cảnh phủ kín nên bỏ kênh trong suốt; sách cần nó vì đặt lên cảnh.
    goc = Image.open(tep).convert('RGB' if ten in CANH else 'RGBA')
    for hau_to, rong in co:
        anh = goc if goc.width == rong else goc.resize((rong, round(goc.height * rong / goc.width)), Image.LANCZOS)
        ra = os.path.join(RA, f'{ten}{hau_to}.webp')
        anh.save(ra, 'WEBP', quality=q, method=6)
        print(os.path.basename(ra), anh.size, os.path.getsize(ra) // 1024, 'KB')
