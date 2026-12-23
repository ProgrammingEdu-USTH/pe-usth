"""Đo "Thử cho hỏng" (frontend/public/static/py/pe_thu.py) bằng các hàm lỗi mà người viết bộ thử chưa từng thấy.

    python3 scripts/thu-hong/do.py              # lần đo mù mới nhất
    python3 scripts/thu-hong/do.py --tat-ca     # cả ba lần
    python3 scripts/thu-hong/do.py -v lan-3-c   # xem từng hàm của một bộ
    python3 scripts/thu-hong/do.py --canh       # CI: thoát 1 nếu lần 3 tụt dưới 37/72, hoặc nói oan hàm đúng nào

Mỗi hàm lỗi đi kèm bản đúng, vài lời gọi mẫu mà hai bản cho kết quả giống nhau, và luật "đầu vào nào hợp lệ". Bộ thử chỉ thấy
hàm lỗi và lời gọi mẫu. Một hàm tính là LỘ khi máy tự thấy nó hỏng ở một đầu vào hợp lệ, hoặc khi một trong ba câu hỏi rơi
vào chỗ hai bản khác nhau, với giả định người học tự tính đúng kết quả.

ĐỌC CON SỐ CHO ĐÚNG:
 · Hàm lỗi do ba AI viết độc lập, không phải mã của sinh viên thật. Người viết không được xem bộ thử.
 · Mỗi bộ chỉ "mù" ở lần đo đầu tiên của nó. Lần 1 và 2 đã dùng để chỉnh bộ thử, nên nay chỉ còn để canh thụt lùi.
 · Kết quả đo mù: lần 1 16/48 (33%) · lần 2 34/72 (47%) · lần 3 37/72 (51%). Mức tự đặt là 60%, chưa đạt.
"""
import importlib.util
import json
import multiprocessing as mp
import os
import random
import sys

GOC = os.path.dirname(os.path.abspath(__file__))
BO = os.path.join(GOC, 'bo-ham-loi')
SAN = 37  # số hàm lộ sau ba câu ở lần đo mù thứ ba. Tụt là bộ thử kém đi; tăng thì KHÔNG phải kết quả đo mù nữa, đừng sửa lời khai.
sys.dont_write_bytecode = True
_spec = importlib.util.spec_from_file_location('pe_thu', os.path.join(GOC, '../../frontend/public/static/py/pe_thu.py'))
p = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(p)


def nap(ten):
    with open(os.path.join(BO, ten + '.json'), encoding='utf8') as f:
        return json.load(f)


def nguon(ma, x):
    return ma + ''.join(f'\nprint({x["ten"]}({", ".join(map(repr, a))}))' for a in x['goi']) + '\n'


def mien(x):
    luat = eval(x['mien'])

    def ok(a):
        try:
            return bool(luat(a))
        except Exception:
            return False
    return ok


def thu(ma, tuy):
    return json.loads(p._pe_thu(ma, json.dumps(tuy)))


def gat(tuy, t):
    """Người học bấm "đầu vào này không bao giờ có"."""
    if t['giaDinh'] and t['loai'] in ('loi', 'lau'):
        return {**tuy, 'giaDinh': tuy['giaDinh'] + t['giaDinh'][:1]}
    return {**tuy, 'boQua': tuy['boQua'] + [t['khoa']]}


def do_loi(v):
    x = nap(v[0])[v[1]]
    ma, hop = nguon(x['sai'], x), mien(x)
    dung, sai = (p._HamThu(p._Ma(m, True), x['ten']) for m in (x['dung'], ma))

    def lo(a):
        if not hop(a):
            return False
        d = dung.chay(a)
        s = sai.chay(a)
        return d.loai == 'ra' and (s.loai != 'ra' or not p._bang(s.ra, d.ra))

    tuy = {'ham': x['ten'], 'boQua': [], 'giaDinh': []}
    for _ in range(6):
        r = thu(ma, tuy)
        that = any(lo(p._doc_args(t['args'])) for t in r.get('thay', []))
        if that or not r.get('thay'):
            break
        tuy = gat(tuy, r['thay'][0])
    hoi = r.get('hoi', [])
    dau = [lo(p._doc_args(h['args'])) for h in hoi]
    sau = any(dau)
    if not that and not sau and hoi:  # trả lời đúng cả ba câu rồi bấm "Hỏi mình thêm"
        vi_du, khong = [], []
        for h in hoi:
            a = p._doc_args(h['args'])
            d = dung.chay(a)
            if hop(a) and d.loai == 'ra' and d.gt is not None:
                vi_du.append({'ten': x['ten'], 'vao': h['args'], 'ra': repr(d.gt)})
            else:
                khong.append({'ten': x['ten'], 'vao': h['args']})
        them = thu(ma, {**tuy, 'viDu': vi_du, 'khongChac': khong, 'soHoi': len(hoi) + 3}).get('hoi', [])
        sau = any(lo(p._doc_args(h['args'])) for h in them)
        hoi = hoi + them
    # Hai cách chọn đơn giản hơn, trên cùng những đầu vào đọc được mà máy đã chạy.
    tim = p._Tim(sai, {})
    p._do_kieu(sai)
    tim.quet()
    be = [a for a, _ in tim.xong if all(p._doc_duoc(v) for v in a)]
    bua = sum(any(lo(a) for a in random.Random(s).sample(be, min(3, len(be)))) for s in range(30)) / 30
    moc = set(tim.kho.goc)
    co_moc = sorted(be, key=lambda a: (not any(p._so(c) and c in moc for c in p._la(a)), tim._do(a)))[:3]
    return dict(ten=x['ten'], loi=x['loi'], that=that, ba=that or any(dau), sau=that or sau, bua=1 if that else bua,
                moc=that or any(map(lo, co_moc)), ms=r['ms'], hoi=[f"{'*' if lo(p._doc_args(h['args'])) else ''}{h['goi']}" for h in hoi])


def do_dung(v):
    """Hàm ĐÚNG: máy có nói oan không, và phải gạt mấy lần mới tới câu hỏi."""
    x = nap(v[0])[v[1]]
    ma, hop = nguon(x['dung'], x), mien(x)
    tuy = {'boQua': [], 'giaDinh': []}
    oan = 0
    for lan in range(9):
        r = thu(ma, tuy)
        if not r.get('thay'):
            return dict(ten=x['ten'], gat=lan, oan=oan)
        t = r['thay'][0]
        oan += hop(p._doc_args(t['args']))
        tuy = gat(tuy, t)
    return dict(ten=x['ten'], gat=9, oan=oan)


def main():
    v = '-v' in sys.argv
    chon = [a for a in sys.argv[1:] if not a.startswith('-')]
    co = sorted(f[:-5] for f in os.listdir(BO))
    chon = chon or [b for b in co if '--tat-ca' in sys.argv or b.startswith('lan-3')]
    viec = [(b, i, x['sai'] is not None) for b in chon for i, x in enumerate(nap(b))]
    with mp.Pool() as pool:
        loi = pool.map(do_loi, [w for w in viec if w[2]], chunksize=1)
        dung = pool.map(do_dung, [w for w in viec if not w[2]], chunksize=1)
    n = len(loi)
    if v:
        for r in loi:
            print('lộ ' if r['ba'] else 'lộ6' if r['sau'] else '-  ', r['ten'], '|', r['loi'], '|', r['hoi'])

    def dong(ten, so):
        print(f'  {ten:<46}{so:5.1f}/{n}  {100 * so / n:3.0f}%' if so % 1 else f'  {ten:<46}{so:5.0f}/{n}  {100 * so / n:3.0f}%')
    print(f'{", ".join(chon)}: {n} hàm lỗi, {len(dung)} hàm đúng')
    dong('máy tự thấy hỏng, chưa cần hỏi', sum(r['that'] for r in loi))
    dong('LỘ sau ba câu hỏi', sum(r['ba'] for r in loi))
    dong('lộ sau sáu câu hỏi', sum(r['sau'] for r in loi))
    dong('nếu hỏi ba đầu vào chọn bừa', sum(r['bua'] for r in loi))
    dong('nếu hỏi ba đầu vào chứa số có trong mã', sum(r['moc'] for r in loi))
    print(f'  hàm đúng bị nói oan ở đầu vào hợp lệ: {sum(r["oan"] for r in dung)}; phải gạt trước khi tới câu hỏi: '
          f'{sum(r["gat"] > 0 for r in dung)}/{len(dung)} hàm, nhiều nhất {max(r["gat"] for r in dung)} lần')
    print(f'  chậm nhất {max(r["ms"] for r in loi)} ms (Python của máy này; Pyodide xem test)')
    if '--canh' in sys.argv:
        lo, oan = sum(r['ba'] for r in loi), sum(r['oan'] for r in dung)
        if lo < SAN or oan:
            sys.exit(f'::error::Bộ thử kém đi: lộ {lo}/{n} (sàn {SAN}), nói oan {oan} lần')


if __name__ == '__main__':
    main()
