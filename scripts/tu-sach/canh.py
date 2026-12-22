"""Dựng một ảnh của Tủ sách.

    python canh.py ke-mt | ke-dt | bia-mt | bia-dt | ban     cảnh nền (mt: máy tính, dt: điện thoại)
    python canh.py mo-<khoá>                                 cuốn sách đang mở, nhìn từ trên xuống
    python canh.py sach-<khoá> | vang-<khoá>                 cuốn sách đứng; vang = tranh ép nhũ vàng
    ... <độ nét> <số mẫu> <ra.png>

Chỗ đứng của sách đọc từ scene-layout.json, cùng tệp mà trang web đọc: sách KHÔNG hiện trong cảnh nền, chỉ để lại bóng, vì
trang web đặt ảnh sách lên trên để nhấc lên được. z=0 là mép DƯỚI của cảnh."""

import json
import math
import os
import sys

import bpy

from sach import *

BO_CUC = os.path.join(DAY, '../../frontend/src/components/bookshelf/scene-layout.json')
C = json.load(open(BO_CUC, encoding='utf-8'))


def vach(x0, x1, z0, z1, y, w=0.105):
    m = wood('van', (0.040, 0.019, 0.016), (0.120, 0.060, 0.040), 1.0, 0.55, 'Z', 0.35)
    x = x0
    while x < x1:
        box('v', x, x + w - 0.0035, y, y + 0.02, z0, z1, m, 0.0022, 2)
        x += w
    box('nen', x0, x1, y + 0.012, y + 0.03, z0, z1, solid('khe', (0.006, 0.003, 0.003), 0.9))


def ke(z, th, y0, y1, x0, x1):
    m = wood('ke', (0.052, 0.021, 0.010), (0.200, 0.092, 0.042), 1.0, 0.34, 'X', 0.22)
    return box('ke', x0, x1, y0, y1, z - th, z, m, 0.0035, 3)


def bong(slug, x, z, w):
    """Sách chỉ đổ bóng và hắt màu, không hiện: ảnh sách là lớp riêng, để nhấc lên được."""
    o = book(slug)
    o.scale = (w / 651,) * 3
    o.location = (x, 0, z)
    for c in o.children:
        c.visible_camera = False


SAP = [
    ('Git', (0.150, 0.060, 0.020), 0.040, 0.186, 0, 0),
    ('Thuật toán', (0.030, 0.085, 0.090), 0.046, 0.200, -0.006, 0.02),
    ('Web', (0.150, 0.105, 0.045), 0.038, 0.176, 0.010, -0.03),
]


def troi(v):
    w = bpy.context.scene.world.node_tree.nodes['Background']
    w.inputs[0].default_value = (0.16, 0.12, 0.30, 1)
    w.inputs[1].default_value = v


def den_day():
    return solid('den', (1, 0.62, 0.28), 0.5, 0, 14.0), solid('day', (0.02, 0.015, 0.012), 0.6)


def may_tinh(q, sam):
    c = C['ke']['mt']
    s = reset(sam, int(c['rong'] * q), int(c['cao'] * q))
    s.render.film_transparent = False
    troi(0.16)
    Z = (c['cao'] - c['van']) / 1000
    vach(-0.7, 2.4, -0.6, 1.5, 0.215)
    ke(Z, 0.030, -0.075, 0.215, -0.7, 2.4)
    for k, b in c['sach'].items():
        bong(k, b['x'] / 1000, Z, b['w'])
    lying(SAP, 1.196, Z, 0.012, 1)
    ivy((1.285, 0.075, Z + 0.126), 1.0, 3)
    globe((0.112, 0.085, Z), 1.02, 4.2, 2.1)
    b, w = den_day()
    fairy(0.52, 1.12, 0.835, 0.035, 13, b, w)
    fairy(1.12, 1.74, 0.835, 0.040, 13, b, w)
    k = area('key', (0.15, -0.95, 1.35), (0, 0, 0), 0.35, 11, (1, 0.72, 0.44))
    look(k, (0.55, 0.05, Z + 0.05))
    t = area('tran', (0.80, -0.10, 1.42), (0, 0, 0), 1.7, 9.5, (1, 0.68, 0.40), 0.25)
    look(t, (0.72, 0.14, Z))
    f = area('fill', (2.5, -0.8, 1.2), (0, 0, 0), 0.9, 24, (0.52, 0.44, 1.0))
    look(f, (1.2, 0, Z))
    d = area('duoi', (0.6, -1.4, 0.55), (0, 0, 0), 1.4, 4.2, (1, 0.66, 0.42), 0.4)
    look(d, (0.75, 0.2, 0.16))
    camera(0.8, 0.45, 1.6, 20, RX * 20, RZ * 20, 16 / 9)


def dien_thoai(q, sam):
    c = C['ke']['dt']
    R, H2 = c['rong'], c['cao']
    le = c['le']
    s = reset(sam, int(R * q), int(H2 * q))
    s.render.film_transparent = False
    troi(0.16)
    vach(-0.4, 1.2, -0.4, 1.4, 0.17, 0.078)
    Z = [(H2 - v) / 1000 for v in c['van']]
    for z in Z:
        ke(z, 0.017, -0.052, 0.17, -0.4, 1.2)
    for k, b in c['sach'].items():
        bong(k, (b['x'] + le) / 1000, Z[b['tang']], b['w'])
    lying(SAP, (le + 178) / 1000, Z[2], 0.012, 1, 0.88)
    ivy(((le + 262) / 1000, 0.06, Z[2] + 0.111), 0.74, 3)
    globe(((le + 78) / 1000, 0.06, Z[2]), 0.92, 1.5, 2.1)
    b, w = den_day()
    fairy(-0.05, 0.36, H2 / 1000 - 0.032, 0.018, 11, b, w, 0.16)
    fairy(0.36, 0.78, H2 / 1000 - 0.032, 0.020, 11, b, w, 0.16)
    k = area('key', (0.05, -0.95, 1.5), (0, 0, 0), 0.3, 13, (1, 0.72, 0.44))
    look(k, (0.30, 0.05, 0.6))
    for z in Z:
        t = area('tran', (0.33, -0.030, z + 0.180), (0, 0, 0), 0.62, 0.55, (1, 0.68, 0.40), 0.05)
        look(t, (0.33, 0.08, z))
        t.visible_camera = False
    f = area('fill', (1.7, -0.8, 0.9), (0, 0, 0), 0.8, 10, (0.52, 0.44, 1.0))
    look(f, (0.45, 0, 0.4))
    camera(R / 2000, H2 / 2000, R / 1000, 20, RX * 20, RZ * 20, R / H2)


def bia(khoa, q, sam):
    c = C['bia'][khoa]
    R, H2 = c['rong'], c['cao']
    le = c.get('le', 0)
    s = reset(sam, int(R * q), int(H2 * q))
    s.render.film_transparent = False
    troi(0.14)
    Z = (H2 - c['van']) / 1000
    k = c['w'] / 651
    mt = khoa == 'mt'
    vach(-0.9, 2.6, -0.6, 1.6, 0.26 if mt else 0.20, 0.17 if mt else 0.105)
    ke(Z, 0.044 if mt else 0.028, -0.13 if mt else -0.08, 0.26 if mt else 0.20, -0.9, 2.6)
    bong('sql', (c['x'] + le) / 1000, Z, c['w'])
    if mt:
        globe((0.165, 0.10, Z), 1.6, 7.0, 2.1)
        ivy((1.49, 0.10, Z), 1.5, 9, 13)
    else:
        globe(((le + 22) / 1000, 0.09, Z), 0.86, 1.6, 2.1)
        ivy(((le + 352) / 1000, 0.08, Z), 0.72, 9, 11)
    b, w = den_day()
    if mt:
        fairy(0.74, 1.26, 0.862, 0.03, 10, b, w, 0.24)
        fairy(1.26, 1.78, 0.862, 0.03, 10, b, w, 0.24)
    x = (c['x'] + le + c['w'] / 2) / 1000
    l = area('key', (x - 0.5, -0.95, Z + 1.0), (0, 0, 0), 0.3, 13 if mt else 7, (1, 0.72, 0.44))
    look(l, (x, 0.05, Z + 0.2))
    t = area(
        'tran',
        (x, -0.05, Z + 0.95 if mt else Z + 0.5),
        (0, 0, 0),
        1.1 if mt else 0.6,
        8 if mt else 2.4,
        (1, 0.68, 0.40),
        0.2,
    )
    look(t, (x, 0.2, Z))
    f = area('fill', (2.7 if mt else 1.6, -0.9, Z + 0.6), (0, 0, 0), 0.9, 20 if mt else 7, (0.52, 0.44, 1.0))
    look(f, (x + 0.4, 0, Z))
    d = area('duoi', (x, -1.4, 0.5), (0, 0, 0), 1.4, 3.0, (1, 0.66, 0.42), 0.4)
    look(d, (x, 0.2, 0.16))
    camera(R / 2000, H2 / 2000, R / 1000, 20, RX * 20, RZ * 20, R / H2)


def ban(q, sam):
    """Mặt bàn nhìn từ trên: nền cho sách đang mở."""
    s = reset(sam, int(1600 * q), int(900 * q))
    s.render.film_transparent = False
    troi(0.10)
    z = -0.6
    m = wood('ban', (0.034, 0.014, 0.008), (0.115, 0.050, 0.025), 0.8, 0.36, 'X', 0.22)
    while z < 1.6:
        box('v', -1, 3, 0, 0.03, z, z + 0.262, m, 0.0016, 2)
        z += 0.265
    k = area('key', (0.1, -1.2, 1.15), (0, 0, 0), 0.4, 17, (1, 0.72, 0.44))
    look(k, (0.55, 0, 0.55))
    f = area('fill', (2.3, -1.1, 0.1), (0, 0, 0), 0.8, 9, (0.52, 0.44, 1.0))
    look(f, (1.3, 0, 0.35))
    camera(0.8, 0.45, 1.6, 20, 0, 0, 16 / 9)


def sach_mo(slug, q, sam):
    """Sách mở nhìn từ trên, 2000×1000 đơn vị. Trang web kéo giãn phần giữa (border-image), nên mép và góc giữ nguyên cỡ."""
    s = reset(sam, int(2000 * q), int(1000 * q))
    s.view_settings.view_transform = 'Standard'
    s.view_settings.look = 'None'
    w = s.world.node_tree.nodes['Background']
    w.inputs[0].default_value = (1, 0.95, 0.88, 1)
    w.inputs[1].default_value = 0.56
    m, n, out = mat('vai')
    uv = n('ShaderNodeTexCoord').outputs['Object']
    mp = n('ShaderNodeMapping')
    n.set(mp, 'Vector', uv)
    n.set(mp, 'Scale', (1, 1, 1))
    mp.inputs['Rotation'].default_value = (math.pi / 2, 0, 0)
    col, h = cloth(n, mp.outputs[0], KHOA[slug][0], 260.0)
    bp = n('ShaderNodeBump')
    n.set(bp, 'Strength', 0.5)
    n.set(bp, 'Distance', 0.002)
    n.set(bp, 'Height', h)
    b = n('ShaderNodeBsdfPrincipled')
    n.set(b, 'Base Color', col)
    n.set(b, 'Roughness', 0.8)
    n.set(b, 'Normal', bp.outputs[0])
    n.set(out, 'Surface', b.outputs[0])
    box('bia', 0.012, 1.988, 0.0, 0.02, 0.012, 0.988, m, 0.012, 5)

    # Mép giấy: chín tờ thò ra so le, hai màu xen nhau.
    ga = solid('g1', (0.80, 0.69, 0.49), 0.95)
    gb = solid('g2', (0.46, 0.35, 0.21), 0.95)
    gt = solid('g3', (0.90, 0.81, 0.63), 0.95)
    N_ = 9
    for side in (0, 1):
        for i in range(N_):
            e = 0.030 + i * 0.0021
            z0, z1 = 0.030 + i * 0.0004, 0.970 - i * 0.0004
            y = -0.004 * (i + 1)
            xa, xb = (e, 1.0) if side == 0 else (1.0, 2 - e)
            box('l', xa, xb, y, y + 0.0036, z0, z1, ga if i % 2 else gb, 0.0006, 1)
        # tờ trên cùng: cong xuống ở khe giữa
        V = []
        F = []
        k = 60
        e = 0.030 + N_ * 0.0021
        for j in range(k + 1):
            u = j / k
            d = u**2.2 * (1 - e)  # d: khoảng cách tới khe
            yy = -0.004 * N_ - 0.004 - 0.030 * (1 - math.exp(-d / 0.06)) + 0.010 * max(0, d - 0.55)
            x = 1 - d if side == 0 else 1 + d
            for z in (0.0338, 0.9662):
                V.append((x, yy, z))
        for j in range(k):
            F.append((2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2))
        obj('to', V, F, [gt])
    k = area('key', (0.2, -2.6, 1.7), (0, 0, 0), 1.6, 46, (1, 0.95, 0.86))
    look(k, (1, 0, 0.5))
    camera(1.0, 0.5, 2.0, 20, 0, 0, 2.0)


def hau_ky(p, manh=0.55):
    """Quầng sáng quanh đèn."""
    from PIL import Image, ImageFilter, ImageChops

    i = Image.open(p).convert('RGB')
    u = i.width / 1600 if i.width > i.height else i.width / 700
    hot = i.point(lambda v: max(0, (v - 205) * 5))
    for r, g in ((5, 0.55), (18, 0.42), (60, 0.38)):
        b = hot.filter(ImageFilter.GaussianBlur(r * u))
        b = Image.merge(
            'RGB', [c.point(lambda v, k=k: int(v * k * g * manh * 2)) for c, k in zip(b.split(), (1, 0.72, 0.42))]
        )
        i = ImageChops.screen(i, b)
    i.save(p)


CANH = {
    'ke-mt': may_tinh,
    'ke-dt': dien_thoai,
    'bia-mt': lambda *a: bia('mt', *a),
    'bia-dt': lambda *a: bia('dt', *a),
    'ban': ban,
}
if __name__ == '__main__':
    ten, q, sam, ra = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]), os.path.abspath(sys.argv[4])
    loai, _, khoa = ten.partition('-')
    if ten in CANH:
        CANH[ten](q, sam)
    elif loai == 'mo':
        sach_mo(khoa, q, sam)
    else:
        anh_sach(khoa, loai == 'vang', int(750 * q), sam)
    bpy.context.scene.render.filepath = ra
    bpy.ops.render.render(write_still=True)
    if ten in CANH:
        hau_ky(ra)
