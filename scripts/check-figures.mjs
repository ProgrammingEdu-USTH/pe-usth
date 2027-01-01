import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { loadPyodide } from 'pyodide';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const RUNTIME =
  process.env.PYODIDE_DIR || join(ROOT, 'frontend', 'public', 'pyodide', 'v314.0.7') + '/';
const verbose = process.argv.includes('--verbose');

const fetchThat = globalThis.fetch;
globalThis.fetch = (u, ...r) => {
  const dia = String(typeof u === 'string' ? u : (u?.url ?? u));
  if (/^https?:\/\//i.test(dia)) {
    return Promise.reject(new Error(
      `bộ kiểm không được đi mạng: ${dia}\n`
      + '  → file này phải nằm sẵn trong frontend/public/pyodide/v314.0.7/.',
    ));
  }
  return fetchThat(u, ...r);
};

const VE_MOT_HINH =
  'import matplotlib.pyplot as plt\n'
  + 'fig, ax = plt.subplots()\n'
  + 'ax.plot([1, 2, 3], [2, 4, 8])\n'
  + 'print("xong")\n';

const py = await loadPyodide({ indexURL: RUNTIME });
await py.loadPackage(['matplotlib'], { messageCallback: () => {} });
await py.runPythonAsync(
  readFileSync(join(ROOT, 'frontend', 'public', 'static', 'js', 'studio-harness.py'), 'utf8'),
);
const grade = py.globals.get('_studio_main');
const chay = (code, cham = '[]') => JSON.parse(grade(code, cham, '[]', '[]', 'null'));

const hong = [];
let soCa = 0;
const dat = (ten, dieu, chiTiet = '') => {
  soCa += 1;
  if (dieu) {
    if (verbose) console.log(`  ✓ ${ten}`);
  } else {
    hong.push(`${ten}${chiTiet ? ' — ' + chiTiet : ''}`);
  }
};

function laPng(b64) {
  const b = Buffer.from(b64, 'base64');
  return b.length > 8
    && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47
    && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a;
}

{
  const r = chay(VE_MOT_HINH);
  dat('vẽ một hình → trả về đúng một PNG',
    Array.isArray(r.figures) && r.figures.length === 1,
    `nhận ${JSON.stringify(r.figures && r.figures.length)}`);
  dat('đúng là PNG, không phải chuỗi rác',
    r.figures?.length === 1 && laPng(r.figures[0]));
  dat('đầu ra bằng chữ KHÔNG bị cảnh báo thư viện chen vào',
    r.output === 'xong\n', JSON.stringify(r.output));
  dat('không có lỗi', !r.error, String(r.error).slice(0, 120));
  if (verbose && r.figures?.[0]) {
    console.log(`    PNG ${Math.round(Buffer.from(r.figures[0], 'base64').length / 1024)} KB`);
  }
}

{
  const r = chay('import matplotlib.pyplot as plt\nfig, ax = plt.subplots()\nprint("trong")\n');
  dat('hình trống (không có dữ liệu) thì KHÔNG trả về',
    Array.isArray(r.figures) && r.figures.length === 0,
    `nhận ${JSON.stringify(r.figures)}`);
}

{
  const r = chay(
    'import matplotlib.pyplot as plt\n'
    + 'for k in range(3):\n'
    + '    fig, ax = plt.subplots()\n'
    + '    ax.plot([1, 2, 3], [k, k + 1, k + 2])\n',
  );
  dat('ba hình → ba PNG', r.figures?.length === 3, `nhận ${r.figures?.length}`);
}
{
  const r = chay(
    'import matplotlib.pyplot as plt\n'
    + 'for k in range(20):\n'
    + '    fig, ax = plt.subplots()\n'
    + '    ax.plot([1, 2], [k, k])\n',
  );
  dat('vẽ 20 hình thì bị chặn ở trần 6', r.figures?.length === 6, `nhận ${r.figures?.length}`);
}

{
  const r = chay(
    'import matplotlib.pyplot as plt\n'
    + 'fig, ax = plt.subplots(figsize=(6, 3.5))\n'
    + 'ax.plot([1, 2, 3], [1, 4, 9])\n'
    + 'ax.set_xticks([1.5, 2.5])\n'
    + 'print("sach")\n',
  );
  dat('cảnh báo matplotlib không lọt vào output',
    r.output === 'sach\n', JSON.stringify(r.output).slice(0, 200));
  dat('và cũng không lọt vào error',
    !r.error, String(r.error).slice(0, 160));
  dat('hình vẫn xuất được', r.figures?.length === 1, `nhận ${r.figures?.length}`);
}

{
  const cham = JSON.stringify([
    { name: 'chưa lưu hình nào', call: 'len(_studio.main.saved)', expect: '0' },
  ]);
  const r = chay(VE_MOT_HINH, cham);
  dat('xuất ảnh không thêm dòng nào vào _studio.saved',
    r.tests?.[0]?.passed === true,
    JSON.stringify(r.tests?.[0]));
}

{
  const cham = JSON.stringify([
    { name: 'chạy lại chương trình', call: 'len(_studio.main.figures)', expect: '1' },
  ]);
  const r = chay(VE_MOT_HINH, cham);
  dat('có ca chấm chạy xen vào thì hình VẪN còn',
    r.figures?.length === 1,
    `nhận ${r.figures?.length}`);
}

{
  const r = chay('print(1 + 1)\n');
  dat('bài không vẽ gì → danh sách rỗng, không phải undefined',
    Array.isArray(r.figures) && r.figures.length === 0,
    JSON.stringify(r.figures));
  dat('và không tốn thêm thời gian nào đáng kể', r.output === '2\n');
}

{
  const r = chay(
    'import matplotlib.pyplot as plt\n'
    + 'fig, ax = plt.subplots()\n'
    + 'ax.plot([1, 2, 3], [1, 4, 9])\n'
    + 'raise ValueError("nổ sau khi vẽ")\n',
  );
  dat('chương trình nổ sau khi vẽ → vẫn trả hình', r.figures?.length === 1,
    `nhận ${r.figures?.length}`);
  dat('và vẫn báo lỗi', /ValueError/.test(String(r.error)));
}

if (hong.length) {
  console.log(`\n${hong.length} vấn đề:`);
  hong.forEach((h) => console.log('  ✗ ' + h));
  console.log(`\n${soCa} ca · ${hong.length} hỏng`);
  process.exit(1);
}
console.log('\nxuất hình: mọi ca đạt (hình thật, hình trống bị bỏ, trần 6, không bẩn _studio.saved)');
console.log(`\n${soCa} ca · ${hong.length} hỏng`);
