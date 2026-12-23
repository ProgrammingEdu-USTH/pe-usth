"""Sinh cúp VÀNG từ cúp thường của Góc học: `cupTop.webp` -> `cupVang.webp`.

    python3 scripts/cup/cup-vang.py        # cần Pillow và numpy

Tô lại theo độ sáng của chính tranh gốc nên nét vẽ, viền mực và bóng giữ nguyên; bệ gỗ không đổi màu, chỉ tấm biển thành
vàng. Trên thân có thêm vành lá khắc chìm: người không phân biệt được hai màu vẫn thấy hai cúp khác nhau.
Đổi `cupTop.webp` thì chạy lại.
"""
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

THU_MUC = Path(__file__).resolve().parents[2] / 'frontend/public/goc-hoc/items/held'
DINH_BE = 548  # dưới hàng này là bệ gỗ (ảnh 607 x 720)
BIEN = (238, 606, 446, 676)

# Độ sáng của tranh gốc -> màu vàng. Đầu tối giữ gần nguyên màu mực.
MOC = [0, 40, 85, 130, 175, 215, 255]
VANG = np.array([[30, 14, 4], [66, 36, 6], [150, 92, 14], [206, 146, 28], [240, 190, 62], [255, 224, 128], [255, 248, 214]], float)


def to_vang(rgb: np.ndarray) -> np.ndarray:
    sang = rgb @ np.array([0.299, 0.587, 0.114])
    sang = np.where(sang > 40, 40 + (sang - 40) * 1.28, sang).clip(0, 255)
    return np.stack([np.interp(sang, MOC, VANG[:, k]) for k in range(3)], axis=-1)


def vanh_la(co: tuple[int, int]) -> Image.Image:
    """Hai nhánh lá ôm nhau ở giữa thân cúp, vẽ to gấp bốn rồi thu lại cho mịn."""
    r = 4
    anh = Image.new('L', (co[0] * r, co[1] * r), 0)
    but = ImageDraw.Draw(anh)
    cx, cy, bk = 304, 190, 76
    for ben in (-1, 1):
        diem = []
        for do in range(8, 150, 4):
            a = math.radians(90 - ben * do)
            diem.append(((cx + bk * math.cos(a)) * r, (cy + bk * math.sin(a)) * r))
        but.line(diem, fill=255, width=4 * r, joint='curve')
        for do in range(20, 156, 19):
            a = math.radians(90 - ben * do)
            gx, gy = cx + bk * math.cos(a), cy + bk * math.sin(a)
            huong = a - ben * math.pi / 2
            for lech in (-0.75, 0.75):
                h = huong + lech
                dai, rong = 27, 7.5
                mx, my = gx + math.cos(h) * dai * 0.5, gy + math.sin(h) * dai * 0.5
                nx, ny = -math.sin(h) * rong, math.cos(h) * rong
                la = [(gx, gy), (mx + nx, my + ny), (gx + math.cos(h) * dai, gy + math.sin(h) * dai), (mx - nx, my - ny)]
                but.polygon([(x * r, y * r) for x, y in la], fill=255)
    return anh.resize(co, Image.LANCZOS)


def main() -> None:
    goc = Image.open(THU_MUC / 'cupTop.webp').convert('RGBA')
    a = np.asarray(goc).astype(float)
    ra = a.copy()
    ra[:DINH_BE, :, :3] = to_vang(a[:DINH_BE, :, :3])
    x0, y0, x1, y1 = BIEN
    ra[y0:y1, x0:x1, :3] = to_vang(a[y0:y1, x0:x1, :3] * 1.25)

    la = vanh_la(goc.size)
    toi = np.asarray(la).astype(float)[..., None] / 255
    bong = np.asarray(la.transform(la.size, Image.AFFINE, (1, 0, -2, 0, 1, -3)).filter(ImageFilter.GaussianBlur(1))).astype(float)[..., None] / 255
    # Mép sáng lệch xuống dưới, nét tối ở trên: đọc ra là khắc chìm vào kim loại.
    ra[..., :3] = ra[..., :3] * (1 - bong * 0.6) + np.array([255, 240, 180]) * bong * 0.6
    ra[..., :3] = ra[..., :3] * (1 - toi * 0.72) + np.array([112, 62, 6]) * toi * 0.72

    Image.fromarray(ra.clip(0, 255).astype('uint8'), 'RGBA').save(THU_MUC / 'cupVang.webp', quality=88, method=6)


if __name__ == '__main__':
    main()
