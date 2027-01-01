import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
TARGET = HERE.parent.parent / 'frontend' / 'src' / 'lib' / 'curricula.json'
SOURCE = HERE / 'out' / 'curriculum-python-advanced.json'
BUNDLE = HERE / 'out' / 'lessons.json'
GOI_NGUON = HERE / 'source' / 'course.json'


def main() -> int:
    if not BUNDLE.is_file():
        print('LỖI: chưa dựng — chạy `py scripts/pe-da/build.py` trước.', file=sys.stderr)
        return 1
    bai = json.loads(BUNDLE.read_text(encoding='utf-8'))['lessons']
    can = len(json.loads(GOI_NGUON.read_text(encoding='utf-8'))['lessons'])
    if len(bai) != can:
        print(f'LỖI: out/ có {len(bai)} bài nhưng source/course.json có {can} '
              f'— dựng lại bằng `py scripts/pe-da/build.py` trước.',
              file=sys.stderr)
        return 1

    data = json.loads(TARGET.read_text(encoding='utf-8'))
    data['CURRICULA']['python_advanced'] = json.loads(SOURCE.read_text(encoding='utf-8'))
    data['CURRICULA']['python_advanced']['stats'] = {
        'practice': sum(len((b['content_json'].get('step_2') or {}).get('practice') or []) for b in bai),
        'graded': sum(1 for b in bai if (b['content_json'].get('step_4') or {}).get('tests')),
    }
    data.setdefault('LESSON_META', {})['python_advanced'] = [
        {'code': b['lesson_code'], 'minutes': b['estimated_minutes'], 'xp': b['xp_reward']}
        for b in sorted(bai, key=lambda x: x['sort_order'])
    ]
    TARGET.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

    tong = sum(len(m['lessons']) for m in data['CURRICULA']['python_advanced']['modules'])
    phut = sum(b['estimated_minutes'] for b in bai)
    print(f'✓ CURRICULA.python_advanced = {tong} bài, {phut} phút ≈ {phut / 60:.1f} giờ.')
    print('  Nhớ sửa `duration` và `lessons` trong frontend/src/lib/catalog.ts cho khớp.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
