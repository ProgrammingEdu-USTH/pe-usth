"""Đồ vật của Tủ sách, dựng bằng Blender (module `bpy`): cuốn sách bìa vải ép nhũ, gỗ, đèn, chậu thường xuân, chồng sách
nằm. Cảnh ghép từ chúng nằm ở canh.py. Mọi thứ sinh bằng hàm, không dùng tệp mô hình hay ảnh của ai.

1 đơn vị Blender = 1000 đơn vị của scene-layout.json. Sách quay bìa ra phía máy ảnh (-Y), z hướng lên."""

import math
import os

import bpy

DAY = os.path.dirname(os.path.abspath(__file__))
KHUON = os.path.join(DAY, 'khuon')  # khuôn in của bìa, do khuon-in.mjs xuất; không commit
# Bề ngang, bề cao, bề dày của cuốn sách.
W, H, T = 0.651, 0.900, 0.150
# Màu vải và màu mực của tranh, tuyến tính (không phải sRGB).
KHOA = {
    'python': ((0.016, 0.052, 0.130), (0.33, 0.56, 0.86)),
    'sql': ((0.014, 0.078, 0.048), (0.42, 0.74, 0.54)),
    'database-advanced': ((0.135, 0.016, 0.020), (0.90, 0.44, 0.34)),
    'machine-learning': ((0.064, 0.024, 0.125), (0.68, 0.42, 0.82)),
}


def reset(sam=96, w=900, h=1244):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = sam
    s.cycles.use_denoising = True
    s.render.resolution_x = w
    s.render.resolution_y = h
    s.render.film_transparent = True
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    return s


class N:
    """Viết nút vật liệu gọn lại: n('ShaderNodeX', {thuộc tính}, i0=..., Tên_Ổ=...). Giá trị là ổ của nút khác thì nối dây."""

    def __init__(s, m):
        s.t = m.node_tree

    def __call__(s, typ, props=None, **inp):
        n = s.t.nodes.new(typ)
        for k, v in (props or {}).items():
            setattr(n, k, v)
        for k, v in inp.items():
            s.set(n, k, v)
        return n

    def set(s, n, k, v):
        i = n.inputs[int(k[1:])] if k[0] == 'i' and k[1:].isdigit() else n.inputs[k.replace('_', ' ')]
        if isinstance(v, bpy.types.NodeSocket):
            s.t.links.new(v, i)
        else:
            i.default_value = v


def mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    n = N(m)
    out = n('ShaderNodeOutputMaterial')
    return m, n, out


def math_(n, op, a, b=None, c=None, clamp=False):
    x = n('ShaderNodeMath', {'operation': op, 'use_clamp': clamp})
    for i, v in enumerate((a, b, c)):
        if v is not None:
            n.set(x, f'i{i}', v)
    return x.outputs[0]


def mixc(n, f, a, b, bt='MIX'):
    x = n('ShaderNodeMix', {'data_type': 'RGBA', 'blend_type': bt})
    n.set(x, 'i0', f)
    n.set(x, 'i6', a if not isinstance(a, tuple) else (*a, 1))
    n.set(x, 'i7', b if not isinstance(b, tuple) else (*b, 1))
    return x.outputs[2]


def cloth(n, uv, col, thread=230.0):
    """vải bố: hai hướng sợi đan nhau + sợi thô ngẫu nhiên. Trả (màu, độ cao)."""
    sep = n('ShaderNodeSeparateXYZ', i0=uv)
    x, y = sep.outputs[0], sep.outputs[1]
    sx = math_(n, 'SINE', math_(n, 'MULTIPLY', x, thread * math.pi * 2))
    sy = math_(n, 'SINE', math_(n, 'MULTIPLY', y, thread * math.pi * 2 * H / W))
    we = math_(n, 'MULTIPLY', sx, sy)

    def slub(sc):
        mp = n('ShaderNodeMapping')
        n.set(mp, 'Vector', uv)
        n.set(mp, 'Scale', sc)
        no = n('ShaderNodeTexNoise', {'noise_dimensions': '2D'})
        n.set(no, 'Vector', mp.outputs[0])
        n.set(no, 'Scale', 1.0)
        n.set(no, 'Detail', 3.0)
        return no.outputs[0]

    a, b = slub((5, 260, 1)), slub((190, 7, 1))
    big = slub((5, 6, 1))
    sl = math_(n, 'ADD', a, b)
    h = math_(n, 'ADD', math_(n, 'MULTIPLY', we, 0.32), math_(n, 'MULTIPLY', sl, 0.75))
    v = math_(
        n,
        'ADD',
        math_(n, 'MULTIPLY', math_(n, 'SUBTRACT', sl, 1.0), 1.15),
        math_(n, 'ADD', 1.0, math_(n, 'MULTIPLY', math_(n, 'SUBTRACT', big, 0.5), 0.5)),
    )
    v = math_(n, 'ADD', v, math_(n, 'MULTIPLY', we, 0.10))
    hsv = n('ShaderNodeHueSaturation')
    n.set(hsv, 'Color', (*col, 1))
    n.set(hsv, 'Value', v)
    return hsv.outputs[0], h


GOLD = (1.0, 0.66, 0.22)


def cover_mat(slug, gold_all=False, plain=None):
    m, n, out = mat('bia-' + slug)
    col, ink = KHOA.get(slug, (plain, (0.5, 0.4, 0.3)))
    uv = n('ShaderNodeUVMap').outputs[0]
    c, h = cloth(n, uv, col)
    if slug in KHOA:

        def img(k):
            t = n(
                'ShaderNodeTexImage',
                {'image': bpy.data.images.load(os.path.join(KHUON, f'{slug}-{k}.png')), 'extension': 'EXTEND'},
            )
            t.image.colorspace_settings.name = 'Non-Color'
            n.set(t, 'Vector', uv)
            return t.outputs[0]

        art, gd = img('tranh'), img('nhu')
        g = math_(n, 'MAXIMUM', gd, art) if gold_all else gd
        allm = math_(n, 'MAXIMUM', gd, art)
    else:
        g = None
    if g:
        wear = n('ShaderNodeTexNoise', {'noise_dimensions': '2D'})
        n.set(wear, 'Vector', uv)
        n.set(wear, 'Scale', 420.0)
        n.set(wear, 'Detail', 2.0)
        inkc = mixc(n, math_(n, 'MULTIPLY', wear.outputs[0], 0.35), ink, tuple(x * 0.7 for x in ink))
        base = mixc(n, allm, c, inkc)
        base = mixc(n, g, base, GOLD)
        rough = math_(
            n,
            'ADD',
            math_(n, 'MULTIPLY', math_(n, 'SUBTRACT', 1.0, allm), 0.42),
            math_(n, 'ADD', 0.30, math_(n, 'MULTIPLY', wear.outputs[0], 0.16)),
        )
        hh = math_(
            n,
            'ADD',
            math_(n, 'MULTIPLY', h, math_(n, 'SUBTRACT', 1.0, math_(n, 'MULTIPLY', allm, 0.72))),
            math_(n, 'MULTIPLY', allm, -1.9),
        )
    else:
        base, rough, hh = c, 0.78, h
    bp = n('ShaderNodeBump')
    n.set(bp, 'Strength', 0.55)
    n.set(bp, 'Distance', 0.0022)
    n.set(bp, 'Height', hh)
    b = n('ShaderNodeBsdfPrincipled')
    n.set(b, 'Base Color', base)
    n.set(b, 'Roughness', rough)
    n.set(b, 'Normal', bp.outputs[0])
    n.set(b, 'Sheen Weight', 0.10)
    if g:
        n.set(b, 'Metallic', g)
    n.set(out, 'Surface', b.outputs[0])
    return m


def page_mat():
    m, n, out = mat('giay')
    tc = n('ShaderNodeTexCoord').outputs['Object']
    mp = n('ShaderNodeMapping')
    n.set(mp, 'Vector', tc)
    n.set(mp, 'Scale', (3, 520, 3))
    no = n('ShaderNodeTexNoise')
    n.set(no, 'Vector', mp.outputs[0])
    n.set(no, 'Scale', 1.0)
    n.set(no, 'Detail', 2.0)
    r = n('ShaderNodeValToRGB')
    n.set(r, 'Fac', no.outputs[0])
    r.color_ramp.elements[0].position = 0.3
    r.color_ramp.elements[0].color = (0.40, 0.29, 0.16, 1)
    r.color_ramp.elements[1].position = 0.62
    r.color_ramp.elements[1].color = (0.83, 0.73, 0.55, 1)
    b = n('ShaderNodeBsdfPrincipled')
    n.set(b, 'Base Color', r.outputs[0])
    n.set(b, 'Roughness', 0.9)
    n.set(out, 'Surface', b.outputs[0])
    return m


def solid(name, col, rough=0.6, metal=0.0, emit=None):
    m, n, out = mat(name)
    b = n('ShaderNodeBsdfPrincipled')
    n.set(b, 'Base Color', (*col, 1))
    n.set(b, 'Roughness', rough)
    n.set(b, 'Metallic', metal)
    if emit:
        n.set(b, 'Emission Color', (*col, 1))
        n.set(b, 'Emission Strength', emit)
    n.set(out, 'Surface', b.outputs[0])
    return m


def obj(name, verts, faces, mats=(), uvs=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    if uvs:
        l = me.uv_layers.new(name='UVMap')
        for i, lp in enumerate(me.loops):
            l.data[i].uv = uvs[lp.vertex_index]
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    for m in mats:
        me.materials.append(m)
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o


def box(name, x0, x1, y0, y1, z0, z1, m, bev=0, seg=3):
    v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    o = obj(name, v, f, [m], smooth=False)
    if bev:
        b = o.modifiers.new('b', 'BEVEL')
        b.width = bev
        b.segments = seg
        o.data.polygons.foreach_set('use_smooth', [True] * 6)
        o.modifiers.new('n', 'WEIGHTED_NORMAL')
    return o


def book(slug, gold_all=False, plain=None, name=None):
    """Sách đứng quay bìa ra -Y. Gốc: góc trái dưới của bìa trước, mặt bìa ở y=0. Trả Empty cha."""
    p = bpy.data.objects.new(name or slug, None)
    bpy.context.scene.collection.objects.link(p)
    cm = cover_mat(slug, gold_all, plain)
    pm = page_mat()
    th = 0.011
    # bìa trước + gáy + bìa sau: một dải vải chạy vòng, dựng từ mặt cắt (x,y)
    sp = 0.034
    prof = []
    prof.append((W, 0.0))
    for i in range(24):
        prof.append((W - (W - 0.085) * (i + 1) / 24, 0.0))
    for i in range(1, 17):
        x = 0.085 - (0.085 - sp) * i / 16
        g = math.exp(-(((x - 0.060) / 0.0095) ** 2)) * 0.0125
        prof.append((x, g))
    n = 18
    r = T / 2
    for i in range(1, n):
        a = math.pi * i / n
        prof.append((sp - math.sin(a) * sp * 1.0, 0.0 + (1 - math.cos(a)) * r))
    prof += [(x, T - y) for x, y in reversed(prof[25:41])]
    prof += [(W - (W - 0.085) * (24 - i) / 24, T) for i in range(0, 25)]
    V = []
    F = []
    U = []
    nz = 30
    for j in range(nz + 1):
        z = H * j / nz
        for x, y in prof:
            V.append((x, y, z))
            U.append((x / W, z / H))
    k = len(prof)
    for j in range(nz):
        for i in range(k - 1):
            a = j * k + i
            F.append((a, a + 1, a + 1 + k, a + k))
    c = obj('vai', V, F, [cm], U)
    s = c.modifiers.new('s', 'SOLIDIFY')
    s.thickness = th
    s.offset = -1
    b = c.modifiers.new('b', 'BEVEL')
    b.width = 0.0035
    b.segments = 3
    b.limit_method = 'ANGLE'
    b.angle_limit = math.radians(50)
    ins = 0.009
    pg = box('ruot', 0.030, W - ins, th, T - th, ins, H - ins, pm)
    for o in (c, pg):
        o.parent = p
    return p


def area(name, loc, rot, size, power, col, sy=None):
    l = bpy.data.lights.new(name, 'AREA')
    l.energy = power
    l.color = col
    l.size = size
    if sy:
        l.shape = 'RECTANGLE'
        l.size_y = sy
    o = bpy.data.objects.new(name, l)
    o.location = loc
    o.rotation_euler = rot
    bpy.context.scene.collection.objects.link(o)
    return o


def look(o, t):
    from mathutils import Vector

    o.rotation_euler = (Vector(t) - Vector(o.location)).to_track_quat('-Z', 'Y').to_euler()


def camera(cx, cz, wid, D, ox, oz, aspect):
    """Máy ảnh nhìn thẳng, dời ống kính: mặt song song với phim không bị méo, vẫn thấy cạnh phải và trên."""
    c = bpy.data.cameras.new('c')
    o = bpy.data.objects.new('c', c)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o
    o.location = (cx + ox, -D, cz + oz)
    o.rotation_euler = (math.pi / 2, 0, 0)
    c.sensor_width = 36
    c.sensor_fit = 'HORIZONTAL'
    c.lens = 36 * D / wid
    c.shift_x = -ox / wid
    c.shift_y = -oz / wid
    c.clip_end = 100
    return o


def den_sach():
    """Ánh sáng chung cho mọi cuốn: đèn vàng trên trái, trời tím bên phải. Nhũ là mặt gương: nó soi hướng (-.40,-1,-.20) nên
    mảng sáng cho nhũ phải nằm bên TRÁI DƯỚI máy ảnh."""
    w = bpy.context.scene.world.node_tree.nodes['Background']
    w.inputs[0].default_value = (0.10, 0.08, 0.16, 1)
    w.inputs[1].default_value = 0.35
    k = area('key', (-0.75, -1.05, 1.75), (0, 0, 0), 0.5, 46, (1, 0.74, 0.46))
    look(k, (0.25, 0, 0.62))
    f = area('fill', (2.2, -0.5, 1.0), (0, 0, 0), 1.0, 24, (0.64, 0.58, 1.0))
    look(f, (0.6, 0, 0.45))
    g = area('guong', (-1.15, -3.4, 0.35), (0, 0, 0), 1.5, 46, (1, 0.90, 0.70), 1.1)
    look(g, (0.3, 0, 0.5))


RX, RZ = 0.40, 0.20  # độ xiên chung của mọi ảnh: thấy cạnh phải và mép trên


def anh_sach(slug, gold, px, sam):
    """Khung ảnh: rộng .75, cao 1.0 (đơn vị bìa), bìa đặt ở góc trái dưới cách mép .02."""
    s = reset(sam, px, round(px * 1.0 / 0.75))
    den_sach()
    book(slug, gold)
    camera(0.75 / 2 - 0.02, 0.5 - 0.02, 0.75, 20, RX * 20, RZ * 20, 0.75)


# ── cảnh kệ sách ────────────────────────────────────────────────────────────
def wood(name, a, b, scale=1.0, rough=0.42, axis='X', bump=0.25):
    m, n, out = mat(name)
    tc = n('ShaderNodeTexCoord').outputs['Object']
    inf = n('ShaderNodeObjectInfo').outputs['Random']
    off = n('ShaderNodeCombineXYZ')
    n.set(off, 'X', math_(n, 'MULTIPLY', inf, 37.0))
    n.set(off, 'Y', math_(n, 'MULTIPLY', inf, 91.0))
    n.set(off, 'Z', math_(n, 'MULTIPLY', inf, 53.0))
    v = n('ShaderNodeVectorMath', {'operation': 'ADD'})
    n.set(v, 'i0', tc)
    n.set(v, 'i1', off.outputs[0])
    st = (1.1, 16, 16) if axis == 'X' else (16, 16, 1.1)
    mp = n('ShaderNodeMapping')
    n.set(mp, 'Vector', v.outputs[0])
    n.set(mp, 'Scale', tuple(x * scale for x in st))
    big = n('ShaderNodeTexNoise')
    n.set(big, 'Vector', mp.outputs[0])
    n.set(big, 'Scale', 1.0)
    n.set(big, 'Detail', 5.0)
    n.set(big, 'Distortion', 0.7)
    ring = math_(n, 'FRACT', math_(n, 'MULTIPLY', big.outputs[0], 6.0))
    ring = math_(n, 'ABSOLUTE', math_(n, 'SUBTRACT', math_(n, 'MULTIPLY', ring, 2.0), 1.0))
    sf = (4, 230, 230) if axis == 'X' else (230, 230, 4)
    mf = n('ShaderNodeMapping')
    n.set(mf, 'Vector', v.outputs[0])
    n.set(mf, 'Scale', tuple(x * scale for x in sf))
    fine = n('ShaderNodeTexNoise')
    n.set(fine, 'Vector', mf.outputs[0])
    n.set(fine, 'Scale', 1.0)
    n.set(fine, 'Detail', 3.0)
    t = math_(n, 'ADD', math_(n, 'MULTIPLY', ring, 0.38), math_(n, 'MULTIPLY', big.outputs[0], 0.62))
    t = math_(n, 'ADD', t, math_(n, 'MULTIPLY', math_(n, 'SUBTRACT', fine.outputs[0], 0.5), 0.75), clamp=True)
    c = mixc(n, t, a, b)
    hsv = n('ShaderNodeHueSaturation')
    n.set(hsv, 'Color', c)
    n.set(hsv, 'Value', math_(n, 'ADD', 0.86, math_(n, 'MULTIPLY', inf, 0.3)))
    bp = n('ShaderNodeBump')
    n.set(bp, 'Strength', bump)
    n.set(bp, 'Distance', 0.002)
    n.set(bp, 'Height', fine.outputs[0])
    p = n('ShaderNodeBsdfPrincipled')
    n.set(p, 'Base Color', hsv.outputs[0])
    n.set(p, 'Roughness', math_(n, 'ADD', rough, math_(n, 'MULTIPLY', fine.outputs[0], 0.2)))
    n.set(p, 'Normal', bp.outputs[0])
    n.set(out, 'Surface', p.outputs[0])
    return m


def lathe(name, prof, m, loc=(0, 0, 0), k=64):
    V = []
    F = []
    for i in range(k):
        a = 2 * math.pi * i / k
        for r, z in prof:
            V.append((r * math.cos(a), r * math.sin(a), z))
    q = len(prof)
    for i in range(k):
        for j in range(q - 1):
            F.append((i * q + j, ((i + 1) % k) * q + j, ((i + 1) % k) * q + j + 1, i * q + j + 1))
    o = obj(name, V, F, [m])
    o.location = loc
    return o


def ivy(loc, s=1.0, seed=3, stems=11, m=None):
    import random

    R = random.Random(seed)
    if m is None:
        mm = []
        for c in ((0.045, 0.105, 0.030), (0.075, 0.150, 0.040), (0.030, 0.075, 0.028), (0.11, 0.19, 0.06)):
            x, n, out = mat('la')
            b = n('ShaderNodeBsdfPrincipled')
            n.set(b, 'Base Color', (*c, 1))
            n.set(b, 'Roughness', 0.42)
            n.set(b, 'Subsurface Weight', 0.12)
            n.set(out, 'Surface', b.outputs[0])
            mm.append(x)
    pot = solid('dat', (0.33, 0.115, 0.055), 0.75)
    lathe(
        'chau',
        [
            (0.0, 0),
            (0.040 * s, 0),
            (0.052 * s, 0.062 * s),
            (0.059 * s, 0.064 * s),
            (0.060 * s, 0.080 * s),
            (0.053 * s, 0.080 * s),
            (0.050 * s, 0.070 * s),
            (0, 0.070 * s),
        ],
        pot,
        loc,
    )
    st = solid('cuong', (0.09, 0.07, 0.03), 0.6)
    shape = [
        (0, 0),
        (0.32, -0.16),
        (0.52, 0.06),
        (0.36, 0.26),
        (0.56, 0.52),
        (0.26, 0.56),
        (0, 1.0),
        (-0.26, 0.56),
        (-0.56, 0.52),
        (-0.36, 0.26),
        (-0.52, 0.06),
        (-0.32, -0.16),
    ]
    for i in range(stems):
        a = 2 * math.pi * i / stems + R.uniform(-0.25, 0.25)
        L = R.uniform(0.10, 0.24) * s
        up = R.uniform(0.03, 0.085) * s
        P = []
        for k in range(17):
            u = k / 16
            r = (0.02 + L * u**0.8 * 0.62) * 1.0
            z = 0.075 * s + up * math.sin(min(1, u * 1.9) * math.pi / 1.45) - max(0, u - 0.35) ** 1.6 * L * 1.5
            P.append(
                (
                    loc[0] + r * math.cos(a + u * 0.5),
                    loc[1] + r * math.sin(a + u * 0.5) * 0.75,
                    max(loc[2] + z, loc[2] + 0.006),
                )
            )
        cu = bpy.data.curves.new('c', 'CURVE')
        cu.dimensions = '3D'
        cu.bevel_depth = 0.0014 * s
        sp = cu.splines.new('POLY')
        sp.points.add(16)
        for q, pp in zip(sp.points, P):
            q.co = (*pp, 1)
        o = bpy.data.objects.new('c', cu)
        bpy.context.scene.collection.objects.link(o)
        cu.materials.append(st)
        for k in range(1, 17):
            if R.random() < 0.12:
                continue
            sz = R.uniform(0.020, 0.036) * s * (1.1 - 0.4 * k / 16)
            V = [(x * sz, y * sz, (abs(x) * 0.35 - (y - 0.4) ** 2 * 0.25) * sz) for x, y in shape] + [
                (0, 0.35 * sz, -0.05 * sz)
            ]
            F = [(12, j, (j + 1) % 12) for j in range(12)]
            l = obj('la', V, F, [R.choice(mm)], smooth=True)
            l.location = P[k]
            l.rotation_euler = (
                R.uniform(0.7, 1.7),
                R.uniform(-0.7, 0.7),
                a + R.uniform(-1.4, 1.4) - math.pi / 2 if R.random() < 0.45 else R.uniform(-0.9, 0.9),
            )


def globe(loc, s=1.0, power=1.0, strength=9.0):
    brass = solid('dong', (0.62, 0.36, 0.12), 0.28, 1.0)
    lathe(
        'de',
        [
            (0, 0),
            (0.043 * s, 0),
            (0.045 * s, 0.006 * s),
            (0.040 * s, 0.011 * s),
            (0.014 * s, 0.018 * s),
            (0.010 * s, 0.030 * s),
            (0.010 * s, 0.050 * s),
            (0.020 * s, 0.058 * s),
            (0.024 * s, 0.066 * s),
            (0, 0.066 * s),
        ],
        brass,
        loc,
    )
    m, n, out = mat('bong')
    e = n('ShaderNodeEmission')
    lw = n('ShaderNodeLayerWeight')
    n.set(lw, 'Blend', 0.35)
    n.set(e, 'Color', mixc(n, lw.outputs['Facing'], (1, 0.74, 0.42), (0.80, 0.30, 0.07)))
    n.set(e, 'Strength', strength)
    n.set(out, 'Surface', e.outputs[0])
    r = 0.058 * s
    pf = [(r * math.sin(math.pi * i / 24), r - r * math.cos(math.pi * i / 24)) for i in range(25)]
    g = lathe('cau', pf, m, (loc[0], loc[1], loc[2] + 0.064 * s))
    g.scale = (1, 0.3, 1)  # ảnh chụp xiên: cầu thật sẽ thành quả trứng
    p = bpy.data.lights.new('p', 'POINT')
    p.energy = power
    p.color = (1, 0.66, 0.34)
    p.shadow_soft_size = r * 0.9
    o = bpy.data.objects.new('p', p)
    o.location = (loc[0], loc[1], loc[2] + 0.064 * s + r)
    bpy.context.scene.collection.objects.link(o)
    g.visible_shadow = False


def fairy(x0, x1, z, sag, n, m, wire, y=0.20):
    import random

    R = random.Random(5)
    pts = []
    for i in range(n * 6 + 1):
        u = i / (n * 6)
        pts.append((x0 + (x1 - x0) * u, y, z - sag * 4 * u * (1 - u)))
    cu = bpy.data.curves.new('day', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = 0.0011
    sp = cu.splines.new('POLY')
    sp.points.add(len(pts) - 1)
    for q, pp in zip(sp.points, pts):
        q.co = (*pp, 1)
    o = bpy.data.objects.new('day', cu)
    bpy.context.scene.collection.objects.link(o)
    cu.materials.append(wire)
    for i in range(3, len(pts), 6):
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=16, ring_count=10, radius=0.0042, location=(pts[i][0], y - 0.004, pts[i][2] - 0.008)
        )
        bpy.context.object.data.materials.append(m)


def lying(titles, x0, z0, y0, L, scale=1.0):
    """Chồng sách nằm, gáy quay ra. titles từ DƯỚI lên: (chữ, màu vải, dày, dài)."""
    f = bpy.data.fonts.load(os.path.join(KHUON, 'YesevaOne.ttf'))
    z = z0
    pm = page_mat()
    for i, (t, c, th, ln, dx, rot) in enumerate(titles):
        th *= scale
        ln *= scale
        dep = 0.15 * scale
        p = bpy.data.objects.new('nam', None)
        bpy.context.scene.collection.objects.link(p)
        m, n, out = mat('gay')
        g = n('ShaderNodeTexCoord').outputs['Object']
        mp = n('ShaderNodeMapping')
        n.set(mp, 'Vector', g)
        n.set(mp, 'Scale', (1.4, 1.4, 1.4))
        col, h = cloth(n, mp.outputs[0], c, 300.0)
        bp = n('ShaderNodeBump')
        n.set(bp, 'Strength', 0.4)
        n.set(bp, 'Distance', 0.001)
        n.set(bp, 'Height', h)
        b = n('ShaderNodeBsdfPrincipled')
        n.set(b, 'Base Color', col)
        n.set(b, 'Roughness', 0.8)
        n.set(b, 'Normal', bp.outputs[0])
        n.set(out, 'Surface', b.outputs[0])
        # gáy tròn: mặt cắt (y,z)
        k = 14
        V = []
        F = []
        pr = [
            (-math.sin(math.pi * j / k) * 0.016 * scale - 0.0, th / 2 - th / 2 * math.cos(math.pi * j / k))
            for j in range(k + 1)
        ]
        pr = [(dep, 0)] + pr + [(dep, th)]
        for x in (0, ln):
            for y, zz in pr:
                V.append((x, y, zz))
        q = len(pr)
        for j in range(q - 1):
            F.append((j, j + 1, q + j + 1, q + j))
        o = obj('vo', V, F, [m])
        so = o.modifiers.new('s', 'SOLIDIFY')
        so.thickness = 0.004 * scale
        so.offset = 0
        o.parent = p
        pg = box(
            'r',
            0.006 * scale,
            ln - 0.006 * scale,
            0.004 * scale,
            dep - 0.006 * scale,
            0.004 * scale,
            th - 0.004 * scale,
            pm,
        )
        pg.parent = p
        gold = solid('nhu', (1.0, 0.70, 0.30), 0.38, 0.35)
        cu = bpy.data.curves.new('t', 'FONT')
        cu.font = f
        cu.body = t
        cu.size = th * 0.62
        cu.align_x = 'CENTER'
        cu.align_y = 'CENTER'
        cu.extrude = 0.0004
        to = bpy.data.objects.new('t', cu)
        bpy.context.scene.collection.objects.link(to)
        cu.materials.append(gold)
        to.rotation_euler = (math.pi / 2, 0, 0)
        to.location = (ln / 2, -0.0166 * scale - 0.0022 * scale, th * 0.5)
        to.parent = p
        for xx in (0.07, 0.10, 0.90, 0.93):
            V = []
            F = []
            for dxx in (-0.0022 * scale, 0.0022 * scale):
                for j in range(k + 1):
                    V.append((ln * xx + dxx, pr[j + 1][0] - 0.0026 * scale, pr[j + 1][1]))
            for j in range(k):
                F.append((j, j + 1, k + 2 + j, k + 1 + j))
            v = obj('vach', V, F, [gold])
            v.parent = p
        p.location = (x0 + dx * scale, y0, z)
        p.rotation_euler = (0, 0, rot)
        z += th + 0.0006
    return z
