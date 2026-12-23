"""Tính hình tuyết phủ mái nhà ngoài cửa sổ Góc học: `frontend/src/components/goc-hoc/tuyet-mai.js`.

Toạ độ đọc trên `room.webp` (2752 x 1536) phóng đôi quanh cửa sổ, gốc (1036, 620). Mỗi mái là đường nóc và bề dày tuyết; mép
dưới lượn bằng sóng để không thẳng như dải băng trắng.

    python3 scripts/tuyet/mai-nha.py
"""

import math
import random
from pathlib import Path

RA = Path(__file__).resolve().parents[2] / "frontend/src/components/goc-hoc/tuyet-mai.js"
random.seed(7)

# (lớp, đường nóc, bề dày, độ lượn). Lớp: x xa, g gần, b bệ cửa.
MAI = [
    ("x", [(18, 38), (122, 40)], 16, 4),
    ("x", [(18, 108), (240, 112), (368, 132)], 20, 6),
    ("x", [(328, 28), (350, 28)], 12, 2),
    ("x", [(368, 229), (461, 231)], 16, 4),
    ("x", [(463, 275), (562, 276)], 15, 4),
    ("x", [(618, 271), (800, 264), (1035, 264)], 17, 5),
    ("x", [(1036, 189), (1304, 189)], 20, 6),
    ("g", [(1414, 136), (1590, 134)], 22, 6),
    ("g", [(1128, 380), (1245, 252), (1262, 246), (1590, 246)], 66, 14),
    ("g", [(18, 412), (708, 411), (744, 500)], 60, 14),
    ("g", [(102, 347), (186, 347)], 20, 4),
    ("g", [(378, 351), (452, 351)], 18, 4),
    ("g", [(745, 530), (870, 531), (1134, 531)], 24, 7),
    ("g", [(1194, 748), (1590, 760)], 14, 4),
]


def theo(diem, buoc=16):
    ra = []
    for (x0, y0), (x1, y1) in zip(diem, diem[1:]):
        n = max(1, round(math.dist((x0, y0), (x1, y1)) / buoc))
        ra += [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n) for i in range(n)]
    return ra + [diem[-1]]


def muot(diem):
    """Nối các điểm bằng cung bậc hai qua trung điểm: không còn góc gãy."""
    s = ""
    for (x0, y0), (x1, y1) in zip(diem, diem[1:]):
        s += f"Q{x0:.0f} {y0:.0f} {(x0 + x1) / 2:.0f} {(y0 + y1) / 2:.0f}"
    return s + f"L{diem[-1][0]:.0f} {diem[-1][1]:.0f}"


def ve(noc, day, luon):
    tren = theo(noc)
    a, b, c = (random.uniform(0, 6.28) for _ in range(3))
    duoi = []
    for i, (x, y) in enumerate(tren):
        dau = min(1, i / 2.2, (len(tren) - 1 - i) / 2.2)  # mỏng dần ra hai đầu
        d = day + luon * (math.sin(x / 47 + a) + 0.6 * math.sin(x / 21 + b) + 0.35 * math.sin(x / 11 + c))
        duoi.append((x, y + max(4, d * (0.35 + 0.65 * dau))))
    nhap = [(x, y - 3) for x, y in tren]
    return f"M{nhap[0][0]:.0f} {nhap[0][1]:.0f}" + muot(nhap) + "L" + f"{duoi[-1][0]:.0f} {duoi[-1][1]:.0f}" + muot(duoi[::-1]) + "Z"


def be(x0, x1, day=932):
    """Đống tuyết trên bệ ngoài: dày ở hai góc khung, võng ở giữa."""
    a = random.uniform(0, 6.28)
    dinh = []
    for i in range(33):
        t = i / 32
        goc = 46 * (math.exp(-t * 9) + math.exp(-(1 - t) * 9))
        dinh.append((x0 + (x1 - x0) * t, day - 17 - goc - 5 * math.sin(t * 13 + a)))
    return f"M{x0} {day + 8}L{x0} {dinh[0][1]:.0f}" + muot(dinh) + f"L{x1} {day + 8}Z"


xa = "".join(ve(n, d, l) for k, n, d, l in MAI if k == "x")
gan = "".join(ve(n, d, l) for k, n, d, l in MAI if k == "g")
bec = be(14, 1592)
RA.write_text(
    f"""/* SINH bởi scripts/tuyet/mai-nha.py. Tuyết phủ mái nhà ngoài cửa sổ và đọng trên bệ ngoài, vẽ theo toạ độ của room.webp.
   Đứng TRƯỚC các lớp ánh sáng theo giờ nên tuyết tự xanh đi về đêm và ấm lên lúc hoàng hôn. */
export const TUYET_MAI = `<svg id="tuyetMai" viewBox="0 0 2752 1536" aria-hidden="true"><defs>
<linearGradient id="tmG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdfdff"/><stop offset="1" stop-color="#cdd6f3"/></linearGradient>
<filter id="tmX" x="-2%" y="-10%" width="104%" height="120%"><feGaussianBlur stdDeviation="2.6"/></filter>
<filter id="tmN" x="-2%" y="-10%" width="104%" height="120%"><feGaussianBlur stdDeviation="1.7"/></filter></defs>
<g transform="translate(1036 620) scale(.5)"><path d="{xa}" fill="#dfe4fb" opacity=".82" filter="url(#tmX)"/>
<path d="{gan}" fill="#eef1ff" filter="url(#tmN)"/>
<path d="{bec}" fill="url(#tmG)"/></g></svg>`;
""",
    encoding="utf-8",
)
print(RA, RA.stat().st_size, "byte")
