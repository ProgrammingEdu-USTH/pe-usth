from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter
from difflib import SequenceMatcher
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE / 'out'
SOURCE = HERE / 'source' / 'course.json'
PRACTICE = HERE / 'source' / 'practice.json'
MCQ_BO_CODE = HERE / 'mcq-bo-code.json'
ANH = HERE.parent.parent / 'frontend' / 'public' / 'static' / 'da'
DU_LIEU = HERE.parent.parent / 'frontend' / 'public' / 'static' / 'da-dulieu'
TEN_FILE_DU_LIEU = re.compile(r'^[a-z0-9_-]+\.csv$')
CURRICULA = HERE.parent.parent / 'frontend' / 'src' / 'lib' / 'curricula.json'
BOI_CANH = HERE / 'boi-canh.json'

LOAI_KHOI = {'paragraph', 'code', 'terminal', 'figure', 'table', 'diagram'}

LOI: list[str] = []
CANH_BAO: list[str] = []


def loi(msg: str) -> None:
    LOI.append(msg)


def canh_bao(msg: str) -> None:
    CANH_BAO.append(msg)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--strict', action='store_true')
    args = ap.parse_args()

    if not (OUT / 'lessons.json').is_file():
        print('LỖI: chưa dựng — chạy `py scripts/pe-da/build.py` trước.', file=sys.stderr)
        return 1

    bai = json.loads((OUT / 'lessons.json').read_text(encoding='utf-8'))['lessons']
    nguon = json.loads(SOURCE.read_text(encoding='utf-8'))
    nguon_theo_id = {b['id']: b for b in nguon['lessons']}

    kiem_so_luong(bai, nguon)
    kiem_thu_tu(bai)
    kiem_noi_dung(bai, nguon_theo_id)
    kiem_anh(bai)
    kiem_so_do(bai, nguon_theo_id)
    kiem_vet(bai)
    kiem_alt_hinh(bai)
    kiem_bai_tap_doi_nguon(bai)
    kiem_thu_trong_ide(bai)
    kiem_du_lieu(bai)
    kiem_sandbox(bai)
    kiem_chu_nguoi_dung_he_thong(bai)
    kiem_trac_nghiem(bai)
    kiem_ky_tu_db(bai)
    kiem_curricula(bai)
    kiem_tieu_de_mien()

    for m in CANH_BAO:
        print(f'cảnh báo: {m}')
    for m in LOI:
        print(f'LỖI: {m}', file=sys.stderr)

    hong = len(LOI) + (len(CANH_BAO) if args.strict else 0)
    print(f'\n{len(bai)} bài · {len(LOI)} lỗi · {len(CANH_BAO)} cảnh báo'
          f'{" (strict: cảnh báo tính là lỗi)" if args.strict else ""}')
    return 1 if hong else 0


def kiem_so_luong(bai: list[dict], nguon: dict) -> None:
    if len(bai) != len(nguon['lessons']):
        loi(f'dựng ra {len(bai)} bài nhưng nguồn có {len(nguon["lessons"])}')
    ma_nguon = {b['id'] for b in nguon['lessons']}
    ma_dung = {b['lesson_code'] for b in bai}
    if ma_nguon - ma_dung:
        loi(f'bài trong nguồn không được dựng: {sorted(ma_nguon - ma_dung)}')
    if ma_dung - ma_nguon:
        loi(f'bài dựng ra không có trong nguồn: {sorted(ma_dung - ma_nguon)}')


def kiem_thu_tu(bai: list[dict]) -> None:
    thu_tu = [b['sort_order'] for b in bai]
    if sorted(thu_tu) != list(range(1, len(bai) + 1)):
        trung = {t for t in thu_tu if thu_tu.count(t) > 1}
        loi(f'sort_order không phải 1…{len(bai)} liên tục; trùng: {sorted(trung)}')
    ma = [b['lesson_code'] for b in bai]
    if len(set(ma)) != len(ma):
        loi('lesson_code trùng nhau')


def kiem_noi_dung(bai: list[dict], nguon: dict[str, dict]) -> None:
    for b in bai:
        ma = b['lesson_code']
        c = b['content_json']
        man = c.get('step_1', {}).get('read') or []
        if not man:
            loi(f'{ma}: không có màn đọc nào')
        for i, lat in enumerate(man):
            if not lat:
                loi(f'{ma}: màn đọc {i} rỗng')
            for k in lat:
                if k['type'] not in LOAI_KHOI:
                    loi(f'{ma}: màn {i} có loại khối lạ "{k["type"]}" — '
                        f'renderer chỉ dựng {sorted(LOAI_KHOI)}')
                if k['type'] == 'paragraph' and not k.get('text', '').strip():
                    loi(f'{ma}: màn {i} có đoạn văn rỗng')
                if k['type'] in ('code', 'terminal') and not k.get('code', '').strip():
                    loi(f'{ma}: màn {i} có khối code rỗng')
                if k['type'] == 'figure':
                    if not k.get('alt', '').strip():
                        loi(f'{ma}: màn {i} có hình không có lời mô tả (alt)')
                    if not k.get('src', '').lower().endswith('.png'):
                        loi(f'{ma}: màn {i} có hình không phải PNG — {k.get("src")}')

        goc = nguon[ma]
        can = len(goc.get('drills') or []) + len(goc.get('reviewExercises') or [])
        co = len(c.get('step_2', {}).get('practice') or [])
        if co != can:
            loi(f'{ma}: {co} câu luyện tập nhưng nguồn có {can}')
        for j, cau in enumerate(c.get('step_2', {}).get('practice') or []):
            if not cau.get('prompt', '').strip():
                loi(f'{ma}: câu luyện tập {j} không có đề')
            if not cau.get('answer', '').strip():
                loi(f'{ma}: câu luyện tập {j} không có đáp án')

        if b['estimated_minutes'] <= 0 or b['xp_reward'] <= 0:
            loi(f'{ma}: thời lượng hoặc XP bằng 0')
        if not c.get('source', {}).get('slides'):
            canh_bao(f'{ma}: không ghi nguồn (slides rỗng)')


def kiem_anh(bai: list[dict]) -> None:
    can: set[str] = set()
    for b in bai:
        for lat in b['content_json']['step_1']['read']:
            for k in lat:
                if k['type'] == 'figure':
                    ten = k['src'].rsplit('/', 1)[-1]
                    can.add(ten)
                    if not (ANH / ten).is_file():
                        loi(f'{b["lesson_code"]}: trỏ vào hình không có file — {k["src"]}')
    thua = {p.name for p in ANH.glob('*.png')} - can if ANH.is_dir() else set()
    if thua:
        canh_bao(f'{len(thua)} ảnh trong public/static/da/ không bài nào dùng: '
                 f'{", ".join(sorted(thua)[:5])}…')


def kiem_so_do(bai: list[dict], nguon: dict[str, dict]) -> None:
    def gon(t: str) -> str:
        return ''.join(t.split())

    for b in bai:
        ma = b['lesson_code']
        goc = nguon.get(ma) or {}
        khoi_code = [k for k in goc.get('reading') or [] if k['type'] == 'code']
        ma_nguon = gon(''.join((k.get('displayCode') or k.get('code') or '')
                               for k in khoi_code))
        kq_nguon = gon(''.join(str(k.get('displayExpected', k.get('expected')) or '')
                               for k in khoi_code))
        da_thay_code = False
        for i, lat in enumerate(b['content_json']['step_1']['read']):
            for k in lat:
                if k['type'] == 'code':
                    da_thay_code = True
                if k['type'] != 'diagram':
                    continue
                o = f'{ma}: màn {i} sơ đồ'
                if not da_thay_code:
                    loi(f'{o} đứng trước mọi khối code — nó gộp lại điều đoạn '
                        f'code vừa chứng minh, không giới thiệu thay cho code')
                if not str(k.get('title', '')).strip():
                    loi(f'{o} không có tiêu đề')
                lan = k.get('lanes')
                if not isinstance(lan, list) or len(lan) < 2:
                    loi(f'{o} cần ít nhất 2 làn — một làn thì không có gì để so')
                    continue
                if len(lan) % 2:
                    loi(f'{o} có {len(lan)} làn — phải CHẴN để hai làn cạnh nhau '
                        f'so được với nhau')
                for j, l in enumerate(lan):
                    v = f'{o} làn {j}'
                    for truong in ('label', 'note'):
                        chu = str(l.get(truong) or '')
                        if not chu.strip():
                            loi(f'{v} thiếu {truong}')
                        if chu.count('`') % 2:
                            loi(f'{v} có dấu backtick lẻ trong {truong}')
                    buoc = l.get('steps')
                    if not isinstance(buoc, list) or len(buoc) < 2:
                        loi(f'{v} cần ít nhất 2 bước mới là một phép rút gọn')
                        continue
                    if any(not str(x).strip() for x in buoc):
                        loi(f'{v} có bước rỗng')
                        continue
                    if gon(str(buoc[0])) not in ma_nguon:
                        loi(f'{v}: biểu thức "{buoc[0]}" không có trong code '
                            f'của bài {ma} — sơ đồ đã trôi khỏi bài')
                    if gon(str(buoc[-1])) not in kq_nguon:
                        loi(f'{v}: kết quả "{buoc[-1]}" không có trong `expected` '
                            f'của bài {ma} — sơ đồ nói một con số bài không in ra')


def kiem_vet(bai: list[dict]) -> None:
    tran_dong = 42
    tong = 0
    for b in bai:
        ma = b['lesson_code']
        for i, lat in enumerate(b['content_json']['step_1']['read']):
            for k in lat:
                if 'trace' not in k:
                    continue
                o = f'{ma}: màn {i} vết'
                if k['type'] != 'code':
                    loi(f'{o} nằm trên khối "{k["type"]}" — chỉ khối code mới có '
                        'bảng từng bước')
                    continue
                tong += 1
                v = k['trace']
                dong_ma = k['code'].split('\n')
                hang = v.get('rows')
                if not isinstance(hang, list) or len(hang) < 3:
                    loi(f'{o} chỉ có {len(hang or [])} dòng — bảng không nói thêm gì')
                    continue
                if len(hang) > tran_dong:
                    loi(f'{o} có {len(hang)} dòng, quá trần {tran_dong}')
                for h in hang:
                    n = h.get('line')
                    if not isinstance(n, int) or not (1 <= n <= len(dong_ma)):
                        loi(f'{o} trỏ vào dòng {n} nhưng khối chỉ có '
                            f'{len(dong_ma)} dòng — phép cắt vết lệch đoạn')
                        break
                    if not dong_ma[n - 1].strip():
                        loi(f'{o} nói dòng {n} đã chạy nhưng dòng đó RỖNG — '
                            'phép cắt vết lệch đoạn')
                        break
                dd = v.get('predict') or {}
                dap_an = str(dd.get('answer') or '')
                if not dap_an.strip() or not str(dd.get('prompt') or '').strip():
                    loi(f'{o} thiếu câu dự đoán hoặc đáp án')
                    continue
                if re.match(r'^(<|[A-Za-z_][\w.]*: )', dap_an) \
                        or (dap_an.lstrip('-').isdigit() and len(dap_an.lstrip('-')) > 10):
                    loi(f'{o}: đáp án "{dap_an[:40]}" không gõ lại được — '
                        'khâu sinh phải BỎ QUA khối thay vì hỏi câu này')
                if str(dd['prompt']).count('`') % 2:
                    loi(f'{o} có dấu backtick lẻ trong câu hỏi — nó sẽ hiện ra '
                        'nguyên văn trước mặt người học')
                gon = lambda t: ''.join(str(t).split())  # noqa: E731
                if gon(dap_an) and gon(dap_an) in gon(k.get('expected') or ''):
                    loi(f'{o}: đáp án "{dap_an}" đã có sẵn trong ô Kết quả của '
                        'chính khối — câu dự đoán chỉ là chép lại màn hình')
                if dd.get('kind') in ('final', 'mid'):
                    ten = dd.get('var')
                    dat = [h for h in hang
                           if any(ten == t for t, _ in h.get('set') or [])]
                    if not dat:
                        loi(f'{o} hỏi về `{ten}` nhưng không dòng bảng nào hiện '
                            'biến đó — bảng không trả lời được câu hỏi của nó')
                    elif len(dat) == 1:
                        bo_nhay = lambda t: gon(t).replace("'", '').replace('"', '')  # noqa: E731
                        n = dat[0].get('line') or 0
                        if 1 <= n <= len(dong_ma) and bo_nhay(dap_an) in bo_nhay(dong_ma[n - 1]):
                            loi(f'{o}: đáp án "{dap_an}" đã có nguyên văn trên dòng '
                                f'{n} của chính đoạn code — không có gì để đoán')
                elif dd.get('kind') == 'count':
                    lan = sum(1 for h in hang
                              if h.get('line') == dd.get('line') and not h.get('fn'))
                    if str(lan) != dap_an:
                        loi(f'{o} nói dòng {dd.get("line")} chạy {dap_an} lần '
                            f'nhưng bảng đếm được {lan}')
                    n = dd.get('line') or 0
                    cau = dong_ma[n - 1] if 1 <= n <= len(dong_ma) else ''
                    thut = len(cau) - len(cau.lstrip())
                    co_lap = any(
                        re.match(r'\s*(for|while)\b', t)
                        and len(t) - len(t.lstrip()) < thut
                        for t in dong_ma[:max(n - 1, 0)] if t.strip())
                    if re.match(r'\s*(for|while)\b', cau) or not co_lap \
                            or re.search(r'[\[\{(][^\]\})]*\bfor\b', cau):
                        loi(f'{o} đếm số lần chạy của dòng {n} ("{cau.strip()[:40]}") '
                            '— chỉ được hỏi về một dòng THÂN vòng lặp')
                else:
                    loi(f'{o} có loại câu hỏi lạ: {dd.get("kind")!r}')

    for b in bai:
        if b['sort_order'] > 18:
            continue
        if any(k.get('trace') for lat in b['content_json']['step_1']['read'] for k in lat):
            loi(f'{b["lesson_code"]}: bài module 1 mà có bảng từng bước')

    if not tong:
        loi('không bài nào có bảng từng bước — vết đã dựng nhưng không có đường '
            'tới người học (xem traces.json và gen_traces.py)')


KHONG_CO_BAI_TAP: dict[str, str] = {
    'SY14': 'curses không có trong WASM',
    'GU02': 'tkinter không có trong WASM',
    'GU03': 'tkinter không có trong WASM',
    'GU04': 'tkinter không có trong WASM',
    'GU05': 'tkinter không có trong WASM',
    'GU06': 'tkinter không có trong WASM',
    'GU07': 'tkinter không có trong WASM',
    'GU08': 'tkinter không có trong WASM',
    'GU09': 'tkinter không có trong WASM',
    'GU10': 'tkinter không có trong WASM',
    'GU11': 'tkinter không có trong WASM',
    'PY02': 'thủ tục: chọn bản Python và tách môi trường, làm bằng tay',
    'PY03': 'thủ tục: cách gõ trong REPL và notebook',
    'SY04': 'thủ tục: lệnh git chạy ở shell, không phải hàm Python',
    'SY12': 'thủ tục: dựng cây thư mục package rồi chạy bằng `python -m`',
    'GU01': 'khái niệm: so GUI với CLI và chọn toolkit',
    'EX03': 'thủ tục: mở notebook bằng đúng Python của môi trường',
    'EX05': 'khái niệm: GIL và reference counting, không có hàm để chấm',
    'TH07': 'dự án cuối khoá, chính văn bài nói là không có ca chấm nào',
    'CT01': 'gói nguồn chưa soạn; chấm được về nguyên tắc như CT07–CT13',
    'CT02': 'gói nguồn chưa soạn; chấm được về nguyên tắc như CT07–CT13',
    'CT14': 'gói nguồn chưa soạn; chấm được về nguyên tắc như CT07–CT13',
    'CT15': 'gói nguồn chưa soạn; chấm được về nguyên tắc như CT07–CT13',
}


def kiem_bai_tap_doi_nguon(bai: list[dict]) -> None:
    if not PRACTICE.is_file():
        canh_bao('không có source/practice.json — bỏ qua phép đối chiếu bài tập')
        return
    nguon = json.loads(PRACTICE.read_text(encoding='utf-8'))
    ca_nguon = {}
    for b in nguon['lessons']:
        ex = b.get('exercises') or []
        if ex:
            ca_nguon[b['id']] = sum(len(e.get('tests') or e.get('cases') or [])
                                    for e in ex)

    theo_ma = {b['lesson_code']: b for b in bai}
    da_dung = bi_loai = 0
    for ma, can in sorted(ca_nguon.items()):
        b = theo_ma.get(ma)
        if b is None:
            loi(f'{ma}: gói nguồn có bài tập nhưng bản dựng không có bài này')
            continue
        co = (b['content_json'].get('step_4') or {}).get('tests') or []
        if co:
            da_dung += len(co)
            if len(co) != can:
                loi(f'{ma}: {len(co)} ca chấm nhưng nguồn có {can}')
        else:
            bi_loai += can
            ly_do = b.get('_bai_tap') or ''
            if not ly_do.startswith('khong: '):
                loi(f'{ma}: có bài tập trong nguồn mà bản dựng không chấm, '
                    f'và KHÔNG ghi lý do (_bai_tap = {ly_do!r})')

    tong = sum(ca_nguon.values())
    if da_dung + bi_loai != tong:
        loi(f'ca chấm: dựng {da_dung} + loại {bi_loai} ≠ nguồn {tong}')

    khong_co = {b['id'] for b in nguon['lessons']
                if not (b.get('exercises') or [])}
    for ma in sorted(khong_co - set(KHONG_CO_BAI_TAP)):
        loi(f'{ma}: gói nguồn KHÔNG có bài tập nào và bài này CHƯA ĐƯỢC KHAI '
            f'trong KHONG_CO_BAI_TAP. Nếu bài tập vừa bị đánh rơi khỏi nguồn '
            f'thì trả nó về; nếu bài này cố ý không chấm thì khai một dòng kèm '
            f'lý do THẬT (đừng viết "chạy trên máy" — 2 bài local và 5 bài '
            f'mixed vẫn có ca chấm)')
    for ma in sorted(set(KHONG_CO_BAI_TAP) - khong_co):
        loi(f'{ma}: khai trong KHONG_CO_BAI_TAP nhưng gói nguồn ĐÃ có bài tập '
            f'(hoặc bài đã bị xoá) — NGOẠI LỆ ĐÃ LỖI THỜI, gỡ dòng đó đi')


def kiem_thu_trong_ide(bai: list[dict]) -> None:
    for b in bai:
        ma = b['lesson_code']
        c = b['content_json']
        mode = b['_mode']
        co_co: list[str] = []
        for i, lat in enumerate(c.get('step_1', {}).get('read') or []):
            for k in lat:
                if 'tryIt' not in k:
                    continue
                if k['type'] != 'code':
                    loi(f'{ma}: màn {i} có tryIt trên khối "{k["type"]}" — '
                        'chỉ khối code mới bàn giao được sang /ide')
                    continue
                if k['tryIt'] is not True:
                    loi(f'{ma}: màn {i} phát tryIt={k["tryIt"]!r} — chỉ được phát True')
                    continue
                co_co.append(k['code'])

        khoi_du_lieu = (b.get('_du_lieu') or {}).get('blocks') or []
        tat_tu = min(khoi_du_lieu) if khoi_du_lieu else len(_code_bai_doc(c))
        chan_chi_so = {x['block'] for x in b['_blocked']}
        can = sum(1 for i in range(tat_tu) if i not in chan_chi_so)
        if len(co_co) != can:
            loi(f'{ma}: {len(co_co)} khối có nút Thử-trong-IDE nhưng {can} khối chạy được')
        if mode == 'local' and co_co:
            loi(f'{ma}: bài phải chạy trên máy nhưng vẫn có {len(co_co)} nút Thử-trong-IDE')

        bon = c.get('step_4') or {}
        khoi_dau = (None if bon.get('tests') or bon.get('dataFiles')
                    else bon.get('starterCode'))
        if khoi_dau and co_co and _noi_nhu_build(co_co) != khoi_dau:
            loi(f'{ma}: nối các khối có tryIt KHÔNG ra đúng step_4.starterCode — '
                'cờ gắn sai khối')


def kiem_du_lieu(bai: list[dict]) -> None:
    co_san = {p.name for p in DU_LIEU.glob('*.csv')} if DU_LIEU.is_dir() else set()
    for b in bai:
        ma = b['lesson_code']
        c = b['content_json']
        khai = (c.get('step_4') or {}).get('dataFiles') or []
        bao_cao = b.get('_du_lieu') or {}
        if sorted(khai) != sorted(bao_cao.get('files') or []):
            loi(f'{ma}: step_4.dataFiles {khai} lệch với báo cáo {bao_cao.get("files")}')
        for ten in khai:
            if not TEN_FILE_DU_LIEU.match(str(ten)):
                loi(f'{ma}: tên file dữ liệu "{ten}" không phải tên trơn .csv')
            elif ten not in co_san:
                loi(f'{ma}: khai file dữ liệu "{ten}" nhưng '
                    f'frontend/public/static/da-dulieu/ không có — worker nhận 404')
        if len(set(khai)) != len(khai):
            loi(f'{ma}: khai trùng tên file dữ liệu: {khai}')

        khoi_code = [k for lat in (c.get('step_1', {}).get('read') or [])
                     for k in lat if k['type'] == 'code']
        ten_can_do = co_san | set(khai)
        doc_file = {ten for ten in ten_can_do
                    for k in khoi_code if f"'{ten}'" in k['code'] or f'"{ten}"' in k['code']}
        bon = c.get('step_4') or {}
        ma_bai_tap = (f'{bon.get("starterCode") or ""}\n{bon.get("solutionCode") or ""}'
                      if bon.get('tests') else '')
        doc_file |= {ten for ten in ten_can_do
                     if f"'{ten}'" in ma_bai_tap or f'"{ten}"' in ma_bai_tap}
        thua = set(khai) - doc_file
        if thua:
            loi(f'{ma}: khai file dữ liệu {sorted(thua)} nhưng không khối code nào '
                f'đọc chúng — học viên tải thêm một file không ai dùng')
        thieu = doc_file - set(khai)
        if thieu:
            loi(f'{ma}: có mã đọc {sorted(thieu)} nhưng bài KHÔNG khai trong '
                f'step_4.dataFiles — chạy là FileNotFoundError')

        chi_so = set(bao_cao.get('blocks') or [])
        for i, k in enumerate(khoi_code):
            if i in chi_so and k.get('trace'):
                loi(f'{ma}: khối {i} đọc file dữ liệu mà vẫn có bảng từng bước — '
                    'vết được sinh ở nơi không có file đó')
            if i in chi_so and k.get('tryIt'):
                loi(f'{ma}: khối {i} đọc file dữ liệu mà vẫn có nút Thử-trong-IDE — '
                    '/ide không có cơ chế nạp file, người học sẽ nhận FileNotFoundError')


def _code_bai_doc(c: dict) -> list[str]:
    return [k['code'] for lat in (c.get('step_1', {}).get('read') or [])
            for k in lat if k['type'] == 'code']


def _noi_nhu_build(codes: list[str]) -> str:
    if len(codes) == 1:
        return codes[0].rstrip() + '\n'
    phan = [f'# ── Đoạn {i} ──\n{code.rstrip()}' for i, code in enumerate(codes, 1)]
    return '\n\n'.join(phan) + '\n'


SLIDE_CHO_PHEP = {'VZ14', 'GU03'}


def kiem_chu_nguoi_dung_he_thong(bai: list[dict]) -> None:
    for b in bai:
        s4 = b['content_json'].get('step_4') or {}
        for ten, van in (('task.body', (s4.get('task') or {}).get('body')), ('env', s4.get('env'))):
            ma_loi = re.search(r'\bwheel\b|\bWASM\b|/pyodide/', str(van or ''))
            if ma_loi:
                loi(f'{b["lesson_code"]}: step_4.{ten} còn chữ của người dựng "{ma_loi.group(0)}" — '
                    'dịch bằng ly_do_cho_nguoi_hoc() của build.py')
        if b['lesson_code'] in SLIDE_CHO_PHEP:
            continue
        s2 = b['content_json'].get('step_2') or {}
        cau_hoi = [('practice.prompt', p.get('prompt')) for p in s2.get('practice') or []]
        cau_hoi += [('mcq.question', q.get('question')) for q in s2.get('mcq') or []]
        for ten, van in cau_hoi:
            if re.search(r'\bslide\b', str(van or ''), re.I):
                loi(f'{b["lesson_code"]}: step_2.{ten} hỏi vào "slide" — người tự học không có bộ slide USTH; '
                    'viết lại để trả lời được chỉ bằng bài (hoặc thêm mã bài vào SLIDE_CHO_PHEP kèm lý do)')


def kiem_sandbox(bai: list[dict]) -> None:
    hop_le = {
        p.name.split('-')[0].lower().replace('_', '-')
        for p in (HERE.parent.parent / 'frontend' / 'public' / 'pyodide' / 'v314.0.7').glob('*.whl')
    }
    if not hop_le:
        loi('không thấy wheel nào trong /pyodide/v314.0.7/ — luật gói sẽ RỖNG')
    for b in bai:
        bon = b['content_json'].get('step_4') or {}
        mode = b['_mode']
        ma = b['lesson_code']
        co_bai_tap = bool(bon.get('tests'))
        if co_bai_tap:
            kiem_bai_tap(ma, bon, mode)
        elif mode == 'local':
            if bon.get('starterCode'):
                loi(f'{ma}: bài phải chạy trên máy nhưng vẫn phát starterCode')
            if not bon.get('procedure'):
                loi(f'{ma}: bài chạy trên máy nhưng không có các bước hướng dẫn')
        else:
            if not bon.get('starterCode', '').strip():
                loi(f'{ma}: bài chạy được trong trình duyệt nhưng starterCode rỗng')
            if bon.get('procedure'):
                loi(f'{ma}: vừa có starterCode vừa có procedure — ô soạn mã sẽ bị ẩn')
        la = set(bon.get('packages') or []) - hop_le
        if la:
            loi(f'{ma}: khai gói không có wheel trong /pyodide/v314.0.7/ — {sorted(la)}')


def kiem_bai_tap(ma: str, bon: dict, mode: str) -> None:
    if not bon.get('starterCode', '').strip():
        loi(f'{ma}: có ca chấm nhưng starterCode rỗng — bảng ca kiểm thử không có ô để viết')
    if bon.get('procedure'):
        loi(f'{ma}: vừa có ca chấm vừa có procedure — ô soạn mã sẽ bị ẩn')
    if not (bon.get('task') or {}).get('body', '').strip():
        loi(f'{ma}: bài tập không có đề — học viên không biết phải viết gì')
    tieu_de = str((bon.get('task') or {}).get('title') or '')
    if 'terminal' in tieu_de.lower():
        loi(f'{ma}: tiêu đề bài tập "{tieu_de}" nhắc terminal nhưng ô soạn là trình duyệt — '
            'thêm chữ gói practice vào TIEU_DE_BAI_TAP_THAY trong build.py')
    for g in bon.get('hints') or []:
        if re.search(r'file riêng[^.]*plt\.show', str(g.get('body') or ''), re.I):
            loi(f'{ma}: gợi ý nói "mở một file riêng và gọi plt.show()" — chữ của người dựng, '
                'người học không có file riêng nào; dùng CAU_GOI_Y_MOI của build.py')

    giai = bon.get('solutionCode') or ''
    if not giai.strip():
        loi(f'{ma}: bài tập không có lời giải mẫu — check-practice.mjs không có thước đo')
    elif giai.strip() == bon.get('starterCode', '').strip():
        loi(f'{ma}: lời giải mẫu TRÙNG khung đề — khung đề đang chứa đáp án')

    kiem_vi_du_io(ma, bon)

    hd = bon.get('contract') or {}
    la = set(hd) - {'mode', 'inputVariable', 'resultVariable', 'returnType'}
    if la:
        loi(f'{ma}: contract có khoá lạ {sorted(la)} — bộ chấm bỏ qua chúng im lặng')
    if hd.get('mode') == 'script':
        for truong in ('inputVariable', 'resultVariable'):
            if not hd.get(truong):
                loi(f'{ma}: contract mode=script nhưng thiếu {truong}')
    elif hd.get('mode') not in (None, 'function'):
        loi(f'{ma}: contract.mode lạ: {hd.get("mode")!r}')

    bieu_thuc = du_lieu = 0
    for i, ca in enumerate(bon['tests']):
        if not (ca.get('name') or '').strip():
            loi(f'{ma}: ca chấm {i} không có tên — bảng kết quả hiện một dòng trống')
        if 'call' in ca:
            bieu_thuc += 1
            if not ca.get('expect'):
                loi(f'{ma}: ca chấm {i} có call nhưng không có expect')
        elif 'input' in ca and 'expected' in ca:
            du_lieu += 1
        else:
            loi(f'{ma}: ca chấm {i} không theo hợp đồng nào — thiếu cả call và input/expected')
    if bieu_thuc and du_lieu and hd:
        loi(f'{ma}: trộn {bieu_thuc} ca biểu thức với {du_lieu} ca dữ liệu trong một bài')
    if du_lieu and len(bon['tests']) < 2:
        loi(f'{ma}: chỉ có 1 ca chấm — trả hằng là đạt, bài không hỏi gì')
    if du_lieu and mode == 'local' and not bon.get('env'):
        loi(f'{ma}: code bài đọc phải chạy trên máy nhưng bài tập chấm tại đây, '
            'mà không có `env` nói rõ — học viên mất hướng dẫn chạy trên máy')


def kiem_vi_du_io(ma: str, bon: dict) -> None:
    vd = (bon.get('task') or {}).get('io')
    if not vd:
        return
    if not isinstance(vd, list) or not all(
            isinstance(r, dict) and isinstance(r.get('label'), str)
            and isinstance(r.get('value'), str) and r['label'] and r['value']
            for r in vd):
        return loi(f'{ma}: task.io sai hình dạng — mỗi hàng cần label/value là chuỗi')
    nhan = [r['label'] for r in vd]
    if len(set(nhan)) != len(nhan):
        loi(f'{ma}: task.io có nhãn trùng {nhan} — renderer dùng label làm key')
    if len(vd) != 2:
        return loi(f'{ma}: task.io có {len(vd)} hàng, phải đúng 2 (đầu vào + kết quả)')

    ca = next((c for c in bon.get('tests') or []
               if 'input' in c and 'expected' in c), None)
    if ca is None:
        return loi(f'{ma}: có task.io nhưng không ca chấm nào mang input/expected')
    if vd[0]['value'] != repr(ca['input']):
        loi(f'{ma}: task.io hàng 1 đã TRÔI khỏi ca chấm 1 — ô ví dụ ghi '
            f'{vd[0]["value"][:60]!r}, ca chấm là {repr(ca["input"])[:60]!r}')
    if vd[1]['value'] != repr(ca['expected']):
        loi(f'{ma}: task.io hàng 2 đã TRÔI khỏi ca chấm 1 — ô ví dụ ghi '
            f'{vd[1]["value"][:60]!r}, ca chấm là {repr(ca["expected"])[:60]!r}')

    hd = bon.get('contract') or {}
    if hd.get('mode') == 'script':
        for khoa, hang in (('inputVariable', 0), ('resultVariable', 1)):
            ten = hd.get(khoa)
            if ten and not vd[hang]['label'].startswith(ten):
                loi(f'{ma}: task.io hàng {hang + 1} ghi nhãn {vd[hang]["label"]!r} '
                    f'nhưng contract.{khoa} là {ten!r}')


TRAN_ALT_KHUON = 1

ALT_KHUON = 'Biểu đồ do đoạn code trên vẽ ra'


def kiem_alt_hinh(bai: list[dict]) -> None:
    khuon = 0
    for b in bai:
        ma = b['lesson_code']
        thay: dict[str, str] = {}
        for man in (b['content_json'].get('step_1') or {}).get('read') or []:
            for k in man:
                if k.get('type') != 'figure':
                    continue
                alt = (k.get('alt') or '').strip()
                if not alt or alt.startswith(ALT_KHUON):
                    continue
                if alt in thay:
                    loi(f'{ma}: hai hình ({thay[alt]} và {k.get("src", "?")}) dùng CHUNG '
                        f'một alt — người dùng trình đọc màn hình không phân biệt được. '
                        f'Alt phải nói ra thứ KHÁC NHAU giữa chúng.')
                thay[alt] = k.get('src', '?')
        for man in (b['content_json'].get('step_1') or {}).get('read') or []:
            code = ''
            for k in man:
                if k['type'] == 'code':
                    code = k.get('code') or ''
                if k['type'] != 'figure':
                    continue
                alt = (k.get('alt') or '').strip()
                if not alt:
                    loi(f'{ma}: khối figure không có alt — trình đọc màn hình không đọc được gì')
                    continue
                if alt.startswith(ALT_KHUON):
                    khuon += 1
                    continue
                for trich in re.findall(r'"([^"]+)"', alt):
                    if trich not in code:
                        loi(f'{ma}: alt trích "{trich}" nhưng đoạn code không có chuỗi đó '
                            f'— alt đã TRÔI khỏi code')
    if khuon > TRAN_ALT_KHUON:
        loi(f'{khuon} hình còn alt khuôn, trần là {TRAN_ALT_KHUON} — trần CHỈ ĐƯỢC HẠ')
    elif khuon < TRAN_ALT_KHUON:
        canh_bao(f'chỉ còn {khuon} hình mang alt khuôn (trần {TRAN_ALT_KHUON}) — hạ trần đi')


_DINH_DANH = re.compile(r'[A-Za-z_][A-Za-z_0-9]{2,}')
_TU_CHI_VAO_CODE = re.compile(
    r'code|đoạn|lệnh|biến|ở trên|bên trên|dưới đây|in ra|print|đầu ra|output'
    r'|dòng (?:cuối|đầu|thứ|số|\d)'
)


_TRO_RO_VAO_CODE = re.compile(
    r'đoạn|ở trên|bên trên|dưới đây|đầu ra|output|in ra|dòng (?:cuối|đầu|thứ|số|\d)'
    r'|ví dụ (?:đầu|trên|dưới)|code (?:trên|dưới)|lệnh \w+ cuối'
)


def _code_khong_lien_quan(de: str, code: str) -> bool:
    a = {t.lower() for t in _DINH_DANH.findall(de)}
    if len(a) < 2:
        return False
    if a & {t.lower() for t in _DINH_DANH.findall(code)}:
        return False
    return _TU_CHI_VAO_CODE.search(de.lower()) is None


def kiem_trac_nghiem(bai: list[dict]) -> None:
    if not PRACTICE.is_file():
        canh_bao('không có source/practice.json — không đối chiếu được trắc nghiệm')
        return
    nguon = json.loads(PRACTICE.read_text(encoding='utf-8'))
    mcq_nguon: dict[str, list[dict]] = {}
    for l in nguon['lessons']:
        for a in l.get('mcq') or []:
            mcq_nguon[l['id']] = [a] + list(a.get('variants') or [])
            break

    bo_khai: dict[str, str] = {}
    if MCQ_BO_CODE.is_file():
        bo_khai = dict(json.loads(MCQ_BO_CODE.read_text(encoding='utf-8')).get('cau') or {})
    theo_id = {q.get('id'): (ma, q) for ma, ds in mcq_nguon.items() for q in ds}
    for id_cau, ly_do in bo_khai.items():
        if id_cau not in theo_id:
            loi(f'mcq-bo-code.json: {id_cau} không có trong source/practice.json')
            continue
        q_khai = theo_id[id_cau][1]
        code_khai = (q_khai.get('code') or '').strip()
        de_khai = (q_khai.get('prompt') or '').rstrip()
        if not code_khai:
            loi(f'mcq-bo-code.json: {id_cau} không có `code` để bỏ — mục khai thừa')
        elif _TRO_RO_VAO_CODE.search(de_khai.lower()):
            loi(f'mcq-bo-code.json: {id_cau} — đề còn từ chỉ vào code ({de_khai[:60]!r}); '
                'bỏ code thì câu không trả lời được')
        elif _code_khong_lien_quan(de_khai, code_khai):
            loi(f'mcq-bo-code.json: {id_cau} — phép loại tự động đã bắt câu này, mục khai THỪA')
        if len((ly_do or '').strip()) < 40:
            loi(f'mcq-bo-code.json: {id_cau} — lý do quá ngắn ({len((ly_do or "").strip())} ký tự < 40)')
    da_dung_bo: set[str] = set()

    tong = 0
    for b in bai:
        ma = b['lesson_code']
        dung = (b['content_json'].get('step_2') or {}).get('mcq') or []
        goc = mcq_nguon.get(ma) or []
        if not dung:
            if goc:
                loi(f'{ma}: nguồn có {len(goc)} câu trắc nghiệm nhưng bản dựng không phát câu nào')
            continue
        tong += len(dung)
        if len(dung) != b.get('_so_mcq'):
            loi(f'{ma}: _so_mcq={b.get("_so_mcq")} nhưng step_2.mcq có {len(dung)} câu')
        if len(dung) > len(goc):
            loi(f'{ma}: dựng ra {len(dung)} câu nhưng nguồn chỉ có {len(goc)}')
            continue

        for i, q in enumerate(dung):
            g = goc[i]
            de_can = (g.get('prompt') or '').rstrip()
            code_nguon = (g.get('code') or '').strip()
            de_cua_bai = [(x.get('prompt') or '').rstrip() for x in goc[:len(dung)]]
            khai_bo = g.get('id') in bo_khai
            if khai_bo and de_cua_bai.count(de_can) != 1:
                loi(f'{ma} câu {i}: bỏ code theo mcq-bo-code.json sẽ làm đề TRÙNG một câu khác của bài')
            if code_nguon and not ((khai_bo or _code_khong_lien_quan(de_can, code_nguon))
                                   and de_cua_bai.count(de_can) == 1):
                de_can = f'{de_can}\n\n{code_nguon}'
            elif khai_bo:
                da_dung_bo.add(g.get('id'))
            if q.get('question') != de_can:
                loi(f'{ma} câu {i}: `question` không khớp nguồn '
                    f'({"prompt + code" if code_nguon else "prompt"})')
                continue
            lc_goc = g.get('options') or []
            lc_dung = q.get('options') or []
            if len(lc_dung) != len(lc_goc):
                loi(f'{ma} câu {i}: dựng {len(lc_dung)} lựa chọn, nguồn có {len(lc_goc)}')
                continue
            if sorted(o.get('text') or '' for o in lc_dung) != sorted(
                    o.get('text') or '' for o in lc_goc):
                loi(f'{ma} câu {i}: tập chữ của lựa chọn không khớp nguồn')
                continue

            danh_dau = [j for j, o in enumerate(lc_dung) if o.get('correct') is True]
            if len(danh_dau) != 1:
                loi(f'{ma} câu {i}: có {len(danh_dau)} lựa chọn được đánh dấu đúng, cần đúng 1')
                continue
            chu_dung_nguon = next(
                (o.get('text') or '' for o in lc_goc if o.get('id') == g.get('correctOption')),
                None)
            chu_dung_dung = lc_dung[danh_dau[0]].get('text') or ''
            if chu_dung_dung != chu_dung_nguon:
                loi(f'{ma} câu {i}: đánh dấu đúng cho {chu_dung_dung!r}, '
                    f'nhưng nguồn nói correctOption={g.get("correctOption")!r} '
                    f'tức {chu_dung_nguon!r}')
            if not (q.get('question') or '').strip():
                loi(f'{ma} câu {i}: câu hỏi rỗng')
            fb_nguon = {o.get('text') or '': (o.get('feedback') or '') for o in lc_goc}
            for j, o in enumerate(lc_dung):
                chu = o.get('text') or ''
                if not chu.strip():
                    loi(f'{ma} câu {i}: lựa chọn {j} không có chữ')
                if fb_nguon.get(chu, '').strip() and not (o.get('detail') or '').strip():
                    loi(f'{ma} câu {i}: lựa chọn {j} ({chu!r}) mất `detail` — nguồn CÓ feedback')
                if fb_nguon.get(chu) and (o.get('detail') or '') != fb_nguon[chu]:
                    loi(f'{ma} câu {i}: lựa chọn {j} ({chu!r}) mang `detail` của phương án khác')

    for b in bai:
        n = len((b['content_json'].get('step_2') or {}).get('mcq') or [])
        if n and n < 3:
            loi(f'{b["lesson_code"]}: chỉ {n} câu trắc nghiệm — cần ≥3 để 2 bài '
                'đủ MIN_POOL=5 của kho quiz')
    if tong and tong != 3 * len(bai):
        canh_bao(f'tổng câu trắc nghiệm là {tong}, không phải 3 × {len(bai)} bài')
    for id_cau in sorted(set(bo_khai) - da_dung_bo):
        if id_cau in theo_id:
            loi(f'mcq-bo-code.json: {id_cau} không được phát ở bản dựng nào — mục khai CHẾT')

    kiem_vi_tri_dap_an(bai)
    kiem_phuong_an(bai)


NGUONG_LECH_VI_TRI = 8.0

TRAN_LECH_DO_DAI = 21

CAM_PHUONG_AN = (
    ('tất cả', 'đúng'), ('tất cả', 'trên'), ('cả ba', 'đúng'), ('cả 3', 'đúng'),
    ('không', 'nào', 'đúng'), ('all of the above',), ('none of the above',),
)


def _la_day_so(texts: list[str]) -> bool:
    if not texts:
        return False
    for t in texts:
        try:
            float((t or '').strip().replace('_', ''))
        except ValueError:
            return False
    return True


def kiem_vi_tri_dap_an(bai: list[dict]) -> None:
    vi_tri: list[int] = []
    so_lua_chon = Counter()
    for b in bai:
        ma = b['lesson_code']
        cau = (b['content_json'].get('step_2') or {}).get('mcq') or []
        trong_bai: list[int] = []
        toan_day_so = bool(cau)
        for q in cau:
            op = q.get('options') or []
            j = next((k for k, o in enumerate(op) if o.get('correct') is True), None)
            if j is None:
                continue
            trong_bai.append(j)
            vi_tri.append(j)
            so_lua_chon[len(op)] += 1
            if not _la_day_so([o.get('text') or '' for o in op]):
                toan_day_so = False
        if len(trong_bai) > 1 and len(set(trong_bai)) == 1 and not toan_day_so:
            loi(f'{ma}: cả {len(trong_bai)} câu trắc nghiệm có đáp án ở cùng vị trí '
                f'{trong_bai[0] + 1} — bấm một phương án là đúng hết bài')
    if not vi_tri:
        return
    k = max(so_lua_chon) if so_lua_chon else 3
    deu = 100.0 / k
    dem = Counter(vi_tri)
    for p in range(k):
        ti_le = 100.0 * dem.get(p, 0) / len(vi_tri)
        if abs(ti_le - deu) > NGUONG_LECH_VI_TRI:
            loi(f'đáp án ở vị trí {p + 1} chiếm {ti_le:.1f}% ({dem.get(p, 0)}/{len(vi_tri)} '
                f'câu), lệch quá {NGUONG_LECH_VI_TRI:.0f} điểm khỏi mức đều {deu:.1f}% — '
                'vị trí đáp án đang theo công thức, không được trộn')


def kiem_phuong_an(bai: list[dict]) -> None:
    cam: list[str] = []
    lech_dai: list[str] = []
    lien_truoc = tong = 0
    for b in bai:
        ma = b['lesson_code']
        for i, q in enumerate((b['content_json'].get('step_2') or {}).get('mcq') or []):
            op = q.get('options') or []
            texts = [o.get('text') or '' for o in op]
            for t in texts:
                thap = t.lower()
                if any(all(x in thap for x in bo) for bo in CAM_PHUONG_AN):
                    cam.append(f'{ma} câu {i}: phương án bị cấm {t!r}')
            j = next((k for k, o in enumerate(op) if o.get('correct') is True), None)
            if j is None or len(op) < 3:
                continue
            tong += 1
            nhieu_dai = max(len(t) for k, t in enumerate(texts) if k != j)
            if len(texts[j]) >= 2 * max(nhieu_dai, 1) + 3:
                lech_dai.append(f'{ma} câu {i}: đáp án {len(texts[j])} ký tự, '
                                f'nhiễu dài nhất {nhieu_dai}')
            giong = max(range(len(texts)), key=lambda k: (
                -1.0 if k == j else SequenceMatcher(None, texts[j], texts[k]).ratio()))
            if giong == j - 1:
                lien_truoc += 1
    for m in cam:
        loi(m)
    if len(lech_dai) > TRAN_LECH_DO_DAI:
        loi(f'{len(lech_dai)} câu có đáp án dài hơn hẳn mọi nhiễu, trần là '
            f'{TRAN_LECH_DO_DAI} — đáp án dài hơn hẳn là mẹo lộ bài, '
            f'phải viết lại câu chứ không nới trần. Ví dụ: {lech_dai[:3]}')
    elif len(lech_dai) < TRAN_LECH_DO_DAI:
        canh_bao(f'chỉ còn {len(lech_dai)} câu lệch độ dài (trần {TRAN_LECH_DO_DAI}) — '
                 'hạ TRAN_LECH_DO_DAI trong check.py xuống con số này')
    if tong:
        ti_le = 100.0 * lien_truoc / tong
        if ti_le > 50.0:
            loi(f'{lien_truoc}/{tong} câu ({ti_le:.1f}%) có nhiễu giống đáp án nhất '
                'đứng LIỀN TRƯỚC đáp án — mức tình cờ là 33,3%, đây là một luật '
                'sắp xếp người học đọc ra được')


def kiem_tieu_de_mien() -> None:
    if not BOI_CANH.is_file():
        canh_bao('chưa có scripts/pe-da/boi-canh.json để đối chiếu miền')
        return
    if not CURRICULA.is_file():
        return
    boi_canh = json.loads(BOI_CANH.read_text(encoding='utf-8'))
    ngoai = [m for m in boi_canh['mien'] if m['vaiTro'] == 'ngoai']

    data = json.loads(CURRICULA.read_text(encoding='utf-8'))
    khoa = data.get('CURRICULA', {}).get('python_advanced') or {}

    muc: list[tuple[str, str]] = []
    for m in khoa.get('modules', []):
        muc.append(('tiêu đề module', m.get('title', '')))
    for sk in khoa.get('skills', []):
        muc.append(('mục "Bạn sẽ học được"', sk))

    for nhan, chu in muc:
        thap = chu.lower()
        for mien in ngoai:
            trung = [t for t in mien['tuKhoa'] if t.lower() in thap]
            if trung:
                loi(f'{nhan} còn thuộc miền "{mien["id"]}" ({", ".join(trung)}): {chu!r} '
                    f'— trang khoá học là thứ người học đọc TRƯỚC mọi bài.')


def kiem_ky_tu_db(bai: list[dict]) -> None:
    def duyet(x, duong: str, ra: list) -> None:
        if isinstance(x, str):
            for i, c in enumerate(x):
                m = ord(c)
                if m == 0:
                    ra.append((duong, 'U+0000', x[max(0, i - 30):i + 30]))
                elif 0xD800 <= m <= 0xDFFF:
                    ra.append((duong, 'surrogate lẻ', x[max(0, i - 30):i + 30]))
        elif isinstance(x, list):
            for i, v in enumerate(x):
                duyet(v, f'{duong}[{i}]', ra)
        elif isinstance(x, dict):
            for k, v in x.items():
                duyet(k, f'{duong}.<khoá {k!r}>', ra)
                duyet(v, f'{duong}.{k}', ra)

    for b in bai:
        ra: list = []
        duyet(b.get('content_json'), b['lesson_code'], ra)
        for duong, loai, quanh in ra:
            loi(f'{duong}: {loai} — Postgres jsonb KHÔNG lưu được, nên bài này '
                f'làm hỏng CẢ lần nạp (transaction là một khối). Quanh đó: {quanh!r}')


def kiem_curricula(bai: list[dict]) -> None:
    if not CURRICULA.is_file():
        canh_bao('chưa có frontend/src/lib/curricula.json để đối chiếu')
        return
    data = json.loads(CURRICULA.read_text(encoding='utf-8'))
    khoa = data.get('CURRICULA', {}).get('python_advanced')
    if not khoa:
        loi('curricula.json không có khối python_advanced')
        return
    trong_trang = [t for m in khoa['modules'] for t in m['lessons']]
    trong_db = [b['title'] for b in bai]
    if trong_trang != trong_db:
        loi(f'curricula.json lệch với bản dựng: trang có {len(trong_trang)} bài, '
            f'bản dựng có {len(trong_db)} — chạy `py scripts/pe-da/sync_curricula.py`')


if __name__ == '__main__':
    sys.exit(main())
