"""Bài học nào đem được mã sang "Thử cho hỏng" ở /ide -> frontend/src/lib/thu-hong/bai-thu.json

    python3 scripts/thu-hong/bai-thu.py          # cần numpy trên máy, vì phải chạy lời giải mẫu của các bài NumPy

Chỉ nhận bài mà LỜI GIẢI MẪU đi qua bộ thử không bị chê câu nào và máy có câu để hỏi. Bài nào mã đúng cũng bị chê (thường vì
đầu vào là dictionary và bộ thử bỏ bớt khoá) thì mời vào chỉ làm người học rối. `bai-vuong.test.mjs` chạy lại điều kiện này
bằng Pyodide, và so đề bài với bản dựng: sửa đề mà quên chạy lại tệp này thì đỏ.
"""
import importlib.util
import json
import os
import sys
import textwrap

GOC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')
sys.dont_write_bytecode = True
_spec = importlib.util.spec_from_file_location('pe_thu', os.path.join(GOC, 'frontend/public/static/py/pe_thu.py'))
pe_thu = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pe_thu)

with open(os.path.join(GOC, 'scripts/pe-da/out/lessons.json'), encoding='utf8') as f:
    BAI = json.load(f)['lessons']

ra = {}
for b in BAI:
    s = b['content_json'].get('step_4') or {}
    hop = s.get('contract') or {}
    if b['lesson_code'][:2] not in ('PY', 'NP') or not s.get('tests') or s['tests'][0]['input'] is None:
        continue
    muc = {'no': b['sort_order'], 'ten': b['title'].split(' · ', 1)[1], 'de': s['task']['body'], 'vd': repr(s['tests'][0]['input'])}
    ma, ten = s['solutionCode'].strip(), 'solve'
    if hop.get('mode') == 'script':
        muc |= {'bien': hop['inputVariable'], 'ra': hop['resultVariable']}
        ten = 'tinh'
        ma = f"def tinh({muc['bien']}):\n{textwrap.indent(ma, '    ')}\n    return {muc['ra']}"
    r = json.loads(pe_thu._pe_thu(f"{ma}\n\n\nprint({ten}({muc['vd']}))\n", '{}'))
    if r['loai'] == 'xong' and not r['thay'] and r['hoi']:
        ra[b['lesson_code']] = muc

with open(os.path.join(GOC, 'frontend/src/lib/thu-hong/bai-thu.json'), 'w', encoding='utf8') as f:
    f.write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}' for k, v in ra.items()) + '\n}\n')
print(len(ra), 'bài:', ' '.join(ra))
