from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from build import (  # noqa: E402
    COURSE_ID, PRACTICE, SO_CAU_MCQ, cau_trac_nghiem, la_day_so)

BAN_DUNG = HERE / 'out' / 'lessons.json'
DICH = HERE.parent.parent / 'src' / 'quizzes' / 'post-test-bank.json'

TONG_BIEN_THE = 6


def cau_giu_lai(mcq: dict) -> list[dict]:
    bien_the = list(mcq.get('variants') or [])
    return ([mcq] + bien_the)[SO_CAU_MCQ:]


def doi_hinh_dang(ma: str, giu: list[dict]) -> list[dict]:
    if not giu:
        return []
    goc_gia = {**giu[0], 'variants': giu[1:]}
    return cau_trac_nghiem(goc_gia, ma, so_cau=len(giu))


def gan_code(ra: list[dict], giu: list[dict]) -> int:
    so = 0
    for q, nguon in zip(ra, giu):
        code = (nguon.get('code') or '').strip()
        if not code:
            continue
        if code in q['question']:
            continue
        q['question'] = q['question'].rstrip() + '\n\n' + code
        so += 1
    return so


def kiem_dap_an(ma: str, ra: list[dict], giu: list[dict]) -> list[str]:
    loi: list[str] = []
    if len(ra) != len(giu):
        return [f'{ma}: dựng ra {len(ra)} câu từ {len(giu)} câu nguồn — có câu hỏng, '
                'không ghép được để kiểm đáp án']
    for q, nguon in zip(ra, giu):
        de_can = (nguon.get('prompt') or '').rstrip()
        code_nguon = (nguon.get('code') or '').strip()
        if code_nguon:
            de_can = f'{de_can}\n\n{code_nguon}'
        if q['question'] != de_can:
            loi.append(f'{ma}: đề bài lệch nguồn '
                       f'({"prompt + code" if code_nguon else "prompt"})')
        co_co = [i for i, o in enumerate(q['options']) if o.get('correct') is True]
        if len(co_co) != 1:
            loi.append(f'{ma}: câu "{q["question"][:40]}…" có {len(co_co)} lựa chọn mang cờ đúng')
            continue
        lua_chon_nguon = nguon.get('options') or []
        if len(lua_chon_nguon) != len(q['options']):
            loi.append(f'{ma}: số lựa chọn lệch nguồn ({len(q["options"])} vs {len(lua_chon_nguon)})')
            continue
        chu_dung_nguon = next(
            (o.get('text') or '' for o in lua_chon_nguon
             if o.get('id') == nguon.get('correctOption')), None)
        if (q['options'][co_co[0]].get('text') or '') != chu_dung_nguon:
            loi.append(
                f'{ma}: đáp án lệch nguồn — bản dựng đánh dấu '
                f'{q["options"][co_co[0]].get("text")!r}, nguồn nói '
                f'correctOption="{nguon.get("correctOption")}" tức {chu_dung_nguon!r}')
        if sorted(o.get('text') or '' for o in q['options']) != sorted(
                o.get('text') or '' for o in lua_chon_nguon):
            loi.append(f'{ma}: tập chữ của lựa chọn lệch nguồn')
        fb = {o.get('text') or '': (o.get('feedback') or '') for o in lua_chon_nguon}
        for o in q['options']:
            chu = o.get('text') or ''
            if fb.get(chu) and (o.get('detail') or '') != fb[chu]:
                loi.append(f'{ma}: lựa chọn {chu!r} mang `detail` của phương án khác')
    return loi


def kiem_khong_trung(kho: list[dict], trong_bai: dict[str, list[dict]]) -> list[str]:
    loi: list[str] = []
    for muc in kho:
        ma = muc['lesson_code']
        bai = trong_bai.get(ma) or []
        de_bai = {q.get('question') for q in bai}
        lua_chon = {frozenset(o.get('text') for o in (q.get('options') or [])) for q in bai}
        for q in muc['questions']:
            if q['question'] in de_bai:
                loi.append(f'{ma}: đề bài "{q["question"][:50]}…" ĐÃ phát trong bài')
            khoa = frozenset(o.get('text') for o in q['options'])
            if khoa in lua_chon and not la_day_so([str(t) for t in khoa]):
                loi.append(f'{ma}: bộ lựa chọn {sorted(khoa)} ĐÃ phát trong bài')
    return loi


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--check', action='store_true', help='chỉ kiểm, không ghi file')
    args = ap.parse_args()

    tho = PRACTICE.read_bytes()
    nguon = json.loads(tho.decode('utf-8'))

    if not BAN_DUNG.is_file():
        print(f'THIẾU {BAN_DUNG}: chạy `py scripts/pe-da/build.py` trước, '
              'phép kiểm KHÔNG TRÙNG cần bản dựng thật.', file=sys.stderr)
        return 1
    dung = json.loads(BAN_DUNG.read_text(encoding='utf-8'))
    trong_bai = {b['lesson_code']: b['content_json'].get('step_2', {}).get('mcq', [])
                 for b in dung['lessons']}

    kho: list[dict] = []
    loi: list[str] = []
    so_gap_code = 0
    for l in nguon['lessons']:
        ma = l['id']
        hoat_dong = (l.get('mcq') or [None])[0]
        if not hoat_dong:
            loi.append(f'{ma}: không có hoạt động trắc nghiệm nào')
            continue
        tong = 1 + len(hoat_dong.get('variants') or [])
        if tong != TONG_BIEN_THE:
            loi.append(f'{ma}: nguồn có {tong} câu, chờ {TONG_BIEN_THE}')
        giu = cau_giu_lai(hoat_dong)
        if not giu:
            loi.append(f'{ma}: không còn câu nào sau khi build.py lấy {SO_CAU_MCQ} câu đầu')
            continue
        ra = doi_hinh_dang(ma, giu)
        loi += kiem_dap_an(ma, ra, giu)
        so_gap_code += gan_code(ra, giu)
        if not ra:
            loi.append(f'{ma}: mọi câu giữ lại đều hỏng, bài này không có đề hậu kiểm')
            continue
        kho.append({
            'lesson_code': ma,
            'title': l.get('title') or '',
            'source_ids': [q.get('id') for q in giu],
            'questions': ra,
        })

    so_cau = sum(len(m['questions']) for m in kho)
    loi += kiem_khong_trung(kho, trong_bai)

    print(f'{len(kho)} bài · {so_cau} câu hậu kiểm '
          f'(giữ lại từ câu thứ {SO_CAU_MCQ + 1} trở đi của mỗi bài) · '
          f'{so_gap_code} câu phải gấp `code` vào đề bài')
    print(f'đang phát trong bài: {sum(len(v) for v in trong_bai.values())} câu · '
          f'trùng nhau: {"CÓ — xem lỗi" if loi else "0 câu"}')

    if loi:
        for d in loi[:40]:
            print('LỖI', d, file=sys.stderr)
        print(f'tổng {len(loi)} lỗi', file=sys.stderr)
        return 1

    if args.check:
        return 0

    ra = {
        'schema': 'post-test-bank/v1',
        'course_id': COURSE_ID,
        'practice_sha256': hashlib.sha256(tho).hexdigest(),
        'held_back_from': SO_CAU_MCQ,
        'lessons': kho,
    }
    DICH.write_text(json.dumps(ra, ensure_ascii=False, indent=1) + '\n',
                    encoding='utf-8')
    print(f'✓ ghi vào {DICH}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
