import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const goc = (p) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const docJson = (p) => JSON.parse(readFileSync(goc(p), 'utf8'));
const DICH = goc('frontend/src/lib/lo-trinh/can-hoc-truoc.json');

export const KHOA = ['python_advanced', 'database', 'database_advanced', 'machine_learning'];

function moKhoang(s) {
  const m = /^([A-Z]+)(\d+)\s*[-–]\s*(?:[A-Z]+)?(\d+)$/.exec(s);
  if (!m) return [s];
  return Array.from({ length: +m[3] - +m[2] + 1 }, (_, k) => `${m[1]}${String(+m[2] + k).padStart(m[2].length, '0')}`);
}

export function dungDoThi() {
  const DOC = docJson('frontend/src/lib/doc-courses.json');
  const course = docJson('scripts/pe-da/source/course.json');
  const dung = docJson('scripts/pe-da/out/lessons.json');
  const phutPy = new Map((Array.isArray(dung) ? dung : dung.lessons).map((b) => [b.lesson_code, b.estimated_minutes]));

  const bai = Object.fromEntries(KHOA.map((k) => [k, []]));
  const khoaCua = new Map();
  const them = (khoa, ma, phan, phut) => {
    if (khoaCua.has(ma)) throw new Error(`mã ${ma} có ở cả ${khoaCua.get(ma)} và ${khoa}`);
    khoaCua.set(ma, khoa);
    bai[khoa].push([ma, phan, typeof phut === 'number' && phut > 0 ? phut : null, []]);
  };

  course.groups.forEach((g, i) => g.ids.forEach((id) => them('python_advanced', id, i + 1, phutPy.get(id))));
  for (const k of ['database', 'database_advanced', 'machine_learning']) {
    DOC[k].modules.forEach((m, i) => m.lessons.forEach((l) => them(k, l.code, i + 1, l.minutes)));
  }

  const theoMa = new Map(KHOA.flatMap((k) => bai[k].map((b) => [b[0], b])));
  const boQua = [];
  const noi = (ma, can) => {
    const b = theoMa.get(ma);
    if (!theoMa.has(can)) { if (/^[A-Z]+\d+$/.test(can)) boQua.push(`${ma} ← ${can}`); return; }
    if (can !== ma && !b[3].includes(can)) b[3].push(can);
  };

  const beforeCua = new Map(course.lessons.map((l) => [l.id, l.before]));
  for (const [ma] of bai.python_advanced) for (const c of beforeCua.get(ma) ?? []) noi(ma, c);

  for (const k of ['database', 'database_advanced']) {
    for (const [ma] of bai[k]) {
      const dau = readFileSync(goc(`scripts/pe-doc/source/${k}/${ma}.md`), 'utf8').split('\n').slice(0, 6).join(' ');
      const kq = /(?:(?:Điều kiện trước|Đã học):\s*|Học cùng\s+)(.*?)(?:\.\s|$)/.exec(dau);
      if (!kq) continue;
      for (const tho of kq[1].split(/[,;]|\svà\s/)) {
        const tok = tho.trim().replace(/\s+(?:của|trong) bộ 85 bài.*$/, '');
        for (const c of moKhoang(tok)) if (c) noi(ma, c);
      }
    }
  }

  const sl = docJson('scripts/pe-doc/source/machine_learning/studio-lessons.json').lessons;
  const tim = (o, ra = []) => {
    if (Array.isArray(o)) o.forEach((x) => tim(x, ra));
    else if (o && typeof o === 'object') for (const [key, v] of Object.entries(o)) { if (key === 'prereq' && typeof v === 'string') ra.push(v); else tim(v, ra); }
    return ra;
  };
  sl.forEach((b, i) => {
    const ma = `ML${String(i + 1).padStart(2, '0')}`;
    for (const chuoi of tim(b)) for (const tok of chuoi.split(/[,;]/)) if (tok.trim()) noi(ma, tok.trim());
  });

  return { bai, boQua };
}

export function ghiChuoi(bai) {
  const khoi = KHOA.map((k) => `  "${k}": [\n${bai[k].map((b) => `    ${JSON.stringify(b)}`).join(',\n')}\n  ]`);
  return `{\n${khoi.join(',\n')}\n}\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { bai, boQua } = dungDoThi();
  const moi = ghiChuoi(bai);
  if (process.argv.includes('--kiem')) {
    const cu = readFileSync(DICH, 'utf8').replace(/\r\n/g, '\n');
    if (cu !== moi) {
      console.error('can-hoc-truoc.json LỆCH với nguồn — chạy: node scripts/lo-trinh/can-hoc-truoc.mjs');
      process.exit(1);
    }
  } else {
    writeFileSync(DICH, moi);
  }
  const tong = KHOA.reduce((s, k) => s + bai[k].length, 0);
  const canh = KHOA.reduce((s, k) => s + bai[k].reduce((t, b) => t + b[3].length, 0), 0);
  console.log(`${tong} bài · ${canh} quan hệ học trước · ${boQua.length} mã không có trong bốn khoá${boQua.length ? `: ${boQua.join(', ')}` : ''}`);
}
