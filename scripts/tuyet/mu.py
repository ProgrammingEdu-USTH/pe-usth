"""Vẽ dải tuyết đọng trên mép một tấm thẻ: `frontend/public/static/tuyet/mu.webp`.

Một dải lặp liền mạch theo chiều ngang (mọi sóng đều có số chu kỳ nguyên), nên CSS chỉ cần `repeat-x`. Tính bằng trường
độ cao rồi chiếu sáng từ trên trái, vì một dải trắng phẳng có viền lượn trông như kem trét chứ không như tuyết.

    python3 scripts/tuyet/mu.py        # cần numpy, pillow
"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

RONG, CAO = 1800, 104  # gấp đôi cỡ dùng trong CSS (900 x 52)
MEP = 56  # hàng nằm đúng trên mép thẻ
RA = Path(__file__).resolve().parents[2] / "frontend/public/static/tuyet/mu.webp"

rng = np.random.default_rng(24)
x = np.arange(RONG) / RONG * 2 * np.pi


def song(chu_ky, bien):
    """Tổng các sóng có số chu kỳ nguyên: dải lặp không lộ mối nối."""
    return sum(b * np.sin(k * x + rng.uniform(0, 6.283)) for k, b in zip(chu_ky, bien))


# Mặt trên: gò thoai thoải, vài chỗ phồng. Mặt dưới: rèm tuyết rủ, chỗ dài chỗ ngắn, đáy tròn; cộng bằng log-mũ để hai
# thuỳ cạnh nhau chảy vào nhau, lấy max thì mỗi chỗ giáp là một góc gãy.
tren = 25 + song([2, 3, 5, 9, 13], [6.5, 5.5, 4.2, 2.6, 1.2])
tong = np.ones(RONG)
vi_tri = 0.0
while vi_tri < RONG - 30:
    r = rng.uniform(30, 92)
    sau = rng.uniform(3, 11) + (rng.uniform(9, 20) if rng.random() < 0.3 else 0)
    d = (np.arange(RONG) - (vi_tri + r)) % RONG
    d = np.minimum(d, RONG - d)
    tong += np.expm1(sau * np.exp(-((d / (r * 0.62)) ** 2)) / 3.2)
    vi_tri += r * rng.uniform(1.5, 2.3)
rem = 3.2 * np.log(tong)

y = np.arange(CAO)[:, None]
tu_tren = y - (MEP - tren)[None, :]
tu_duoi = (MEP + 2 + rem)[None, :] - y
trong = np.minimum(tu_tren, tu_duoi)
phu = np.clip(trong + 0.5, 0, 1)


def mo(m, r):
    """Làm mờ, coi hai đầu dải là liền nhau."""
    ba = Image.fromarray(np.tile(m, (1, 3)).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))
    return np.asarray(ba, float)[:, RONG : 2 * RONG]


# Độ cao: phồng nhanh ở rìa rồi bằng dần. Hạt chỉ thoáng qua, nhiều hơn là thành vỏ bánh mì.
hat = mo(rng.random((CAO, RONG)) * 255, 1.6) - 127
cao = mo(np.sqrt(np.clip(trong, 0, 26) / 26) * 255, 2.4) / 255 * 17 + hat * 0.012
gy, gx = np.gradient(np.pad(cao, ((1, 1), (6, 6)), mode="wrap"))
gy, gx = gy[1:-1, 6:-6], gx[1:-1, 6:-6]
n = np.stack([-gx, -gy, np.full_like(gx, 1.25)])
n /= np.linalg.norm(n, axis=0)
sang = np.clip(n[0] * -0.3 + n[1] * -0.66 + n[2] * 0.69, 0, 1)
duoi = np.clip((y - MEP + 10) / 40, 0, 1)  # phần rủ xuống quay lưng với trời nên xanh hơn
t = np.clip(sang * 1.16 - duoi * 0.1, 0, 1)[..., None]
toi, vua, trang = (np.array(c, float) for c in ([166, 180, 216], [222, 231, 247], [255, 255, 255]))
mau = np.where(t < 0.6, toi + (vua - toi) * (t / 0.6), vua + (trang - vua) * ((t - 0.6) / 0.4))

# Bóng mềm của rèm tuyết đổ lên mặt thẻ.
bong = np.zeros((CAO, RONG))
bong[5:] = phu[:-5] * (y[5:] > MEP - 2)
bong = mo(bong * 255, 4) / 255 * 0.3

a = phu + bong * (1 - phu)
rgb = (mau * phu[..., None] + np.array([46, 34, 62]) * (bong * (1 - phu))[..., None]) / np.maximum(a, 1e-4)[..., None]
anh = np.dstack([rgb, a * 255]).clip(0, 255).astype(np.uint8)
RA.parent.mkdir(parents=True, exist_ok=True)
Image.fromarray(anh).save(RA, quality=86, method=6)
print(RA, RA.stat().st_size, "byte")
