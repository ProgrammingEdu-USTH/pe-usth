import sys
from pathlib import Path

from PIL import Image

VAO, RA = Path(sys.argv[1]), Path(sys.argv[2])
TL = 1.3
KHUNG = tuple(round(v * TL) for v in (10, 0, 1010, 860))

for tep in sorted(VAO.glob("chuyen-*.png")):
    anh = Image.open(tep).convert("RGB").crop(KHUNG)
    for rong, q in ((1180, 74), (720, 72)):
        anh.resize((rong, round(rong * 0.86)), Image.LANCZOS).save(RA / f"{tep.stem}-{rong}.webp", quality=q, method=6)
