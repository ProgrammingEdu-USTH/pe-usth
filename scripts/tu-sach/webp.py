"""Đổi PNG vừa vẽ sang WebP đúng cỡ trang web gọi, và vẽ bóng của sách. Dùng: python3 webp.py <thư mục PNG> <thư mục ra>"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

VAO, RA = Path(sys.argv[1]), Path(sys.argv[2])
RA.mkdir(parents=True, exist_ok=True)


def luu(im, ten, q, trong_suot=80):
    im.save(RA / f"{ten}.webp", quality=q, method=6, alpha_quality=trong_suot)


def co(im, rong, cao):
    return im.resize((rong, cao), Image.LANCZOS)


for tep in sorted(VAO.glob("*.png")):
    ten = tep.stem
    im = Image.open(tep).convert("RGB" if ten.endswith("-xa") or ten == "ban" else "RGBA")
    if ten == "ban":
        luu(co(im, 1920, 1080), "ban", 80)
        luu(co(im, 1600, 900).crop((350, 0, 1250, 900)), "ban-900", 78)
    elif ten.startswith("sach-"):
        luu(im, ten, 60, 50)
        for w in (640, 420):
            luu(co(im, w, round(w * 4 / 3)), f"{ten}-{w}", 60, 50)
    elif ten.startswith("mu-"):
        luu(co(im, 750, 170), ten, 78, 70)
    elif ten.startswith("mo-"):
        luu(co(im, 1600, 800), ten, 84, 90)
    else:
        luu(im, ten, 66, 60)
        if "-mt" in ten:
            luu(co(im, 1600, 900), f"{ten}-1600", 68, 60)

# Bóng của sách lên tường và mặt ván: khung 1000×1040 quanh mặt bìa 651×900 đặt ở (60, 60), trùng `.shadow` ở cover.module.css.
x, y, w, h = 60, 60, 651, 900
bong = Image.new("L", (1000, 1040), 0)
ve = ImageDraw.Draw(bong)
ve.polygon([(x + w - 20, y + 60), (x + w + 130, y + 104), (x + w + 130, y + h - 54), (x + w + 14, y + h), (x + w - 20, y + h)], fill=118)
ve.ellipse([x - 26, y + h - 26, x + w + 84, y + h + 24], fill=150)
bong = co(bong.filter(ImageFilter.GaussianBlur(16)), 500, 520)
anh = Image.new("RGBA", bong.size, (20, 8, 20, 0))
anh.putalpha(bong)
luu(anh, "bong", 70)
