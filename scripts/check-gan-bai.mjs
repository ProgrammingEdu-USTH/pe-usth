#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const GOC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const doc = (t) => readFileSync(path.join(GOC, t), 'utf8');
const json = (t) => JSON.parse(doc(t));
const nap = (t) => import(pathToFileURL(path.join(GOC, t)).href);

export const CHUA_CO_BAI = {
  'quan-may/ep1': 'CSS Flexbox',
  'quan-may/ep4': 'hàng đợi M/M/1',
  'quan-may/ep5': 'MoSCoW',
  'quan-may/ep6': 'mạng LAN và địa chỉ IP',
  'quan-may/ep10': 'kể chuyện kỹ thuật theo STAR',
  'quan-may/case-a#1': 'đọc và chọn bằng chứng',
  'quan-may/case-a#3': 'suy luận theo mốc giờ',
  'quan-may/case-b#2': 'CSS Grid',
  'quan-may/case-b#3': 'mô phỏng và phân vị',
  'quan-may/case-b#4': 'phụ thuộc và ưu tiên',
  'quan-may/case-c#1': 'mạng con và prefix',
  'quan-may/case-c#2': 'thứ tự luật tường lửa',
};

export function giaoTrinh() {
  const ra = {
    python_advanced: new Set(json('frontend/src/lib/curricula.json').CURRICULA.python_advanced.modules.flatMap((m) => m.lessons).map((d) => d.split(' · ')[0].trim())),
  };
  for (const [khoa, k] of Object.entries(json('frontend/src/lib/doc-courses.json'))) ra[khoa] = new Set(k.modules.flatMap((m) => m.lessons).map((l) => l.code));
  return ra;
}

const CAU_CUP = 8;

const py = (ma) => ({ khoa: 'python_advanced', ma });

export async function moiMon() {
  const de = await nap('frontend/public/goc-hoc/may-tinh/arena/de-theo-bai.js');
  const { DU_AN_GOI_Y } = await nap('frontend/src/lib/du-an/goi-y-du-an.ts');

  const thuMuc = 'src/arena/problems';
  const idDau = readdirSync(path.join(GOC, thuMuc))
    .filter((t) => t.endsWith('.ts') && !/^(index|types|probes)\.ts$|\.spec\.ts$/.test(t))
    .flatMap((t) => [...doc(`${thuMuc}/${t}`).matchAll(/(?:^\s*id: |\bchallenge\(\s*)'([a-z0-9-]+)',/gm)].map((m) => m[1]));
  const tepCan = `${thuMuc}/can-bai.json`;
  const coCan = existsSync(path.join(GOC, tepCan));
  const can = coCan ? json(tepCan) : {};
  const sot = Object.keys(can).filter((id) => !idDau.includes(id));
  if (sot.length) throw new Error(`cổng đọc sót đề ${sot.join(', ')} trong ${thuMuc}`);

  const cuaSo = {};
  vm.runInNewContext(doc('frontend/public/quan-may/concepts.js'), { window: cuaSo, document: { addEventListener() {} } });
  const { khaiNiem, theo } = cuaSo.PEKhaiNiem.DATA;
  const baiCua = (ids) => ids.flatMap((id) => khaiNiem[id].bai.map((b) => ({ khoa: b.khoa, ma: b.ma })));
  const quanMay = Object.entries(theo).flatMap(([khoa, ds]) =>
    Array.isArray(ds[0]) ? ds.map((c, i) => ({ id: `quan-may/${khoa}#${i + 1}`, bai: baiCua(c) })) : [{ id: `quan-may/${khoa}`, bai: baiCua(ds) }]);

  const khoCup = json('src/quizzes/cup-bank.json').lessons;

  return [
    { nhom: 'Đấu trường, phòng luyện: đề viết mã và bắt lỗi', mon: de.DE.map((d) => ({ id: `luyen/${d.ma}`, bai: [d.bai, ...d.can].map(py) })) },
    { nhom: 'Đấu trường, phòng luyện: câu đoán kết quả', mon: de.CAU.map((c) => ({ id: `doan/${c.ma}`, bai: [c.bai, ...(c.can ?? [])].map(py) })) },
    { nhom: 'Đấu trường, người thật: câu đoán kết quả', mon: json('src/arena-quiz/quiz-bank.json').map((c) => ({ id: `dau-doan/${c.id}`, bai: c.lesson ? [py(c.lesson.split(' · ')[0].trim())] : [] })) },
    { nhom: 'Đấu trường, người thật: đề viết mã', mon: idDau.map((id) => ({ id: `dau-viet/${id}`, bai: (can[id] ?? []).map(py) })), chuaLam: coCan ? null : 'bảng bài cần học nằm ở PR #179, chưa gộp' },
    { nhom: 'Dự án của Playground', mon: DU_AN_GOI_Y.map((d) => ({ id: `du-an/${d.id}`, bai: [...d.can, ...d.luyen].map(py) })) },
    { nhom: 'Quán Mây: tập và chặng vụ việc', mon: quanMay },
    { nhom: 'Cúp', mon: json('src/quizzes/module-test-units.json').units.map((u) => ({ id: `cup/${u.id}`, bai: u.codes.filter((ma) => ma in khoCup).map(py) })).filter((c) => c.bai.length >= CAU_CUP) },
  ];
}

export function xet(nhomMon, giao, khai) {
  const loi = [];
  const daThay = new Set();
  const bang = nhomMon.map(({ nhom, mon, chuaLam }) => {
    if (!mon.length) loi.push(`${nhom}: đọc ra 0 món`);
    let gan = 0;
    let khaiO = 0;
    for (const m of mon) {
      for (const b of m.bai) if (!giao[b.khoa]?.has(b.ma)) loi.push(`${m.id}: bài ${b.ma} không có trong khoá ${b.khoa}`);
      if (m.id in khai) daThay.add(m.id);
      if (m.bai.length) {
        gan += 1;
        if (m.id in khai) loi.push(`${m.id}: đã có bài, gỡ khỏi CHUA_CO_BAI`);
      } else if (m.id in khai) khaiO += 1;
      else if (!chuaLam) loi.push(`${m.id}: không có mã bài nào`);
    }
    return { nhom, tong: mon.length, gan, chuaCoBai: khaiO, chuaLam: chuaLam ?? null };
  });
  for (const id of Object.keys(khai)) if (!daThay.has(id)) loi.push(`${id}: khai ở CHUA_CO_BAI mà không còn món này`);
  return { bang, loi };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { bang, loi } = xet(await moiMon(), giaoTrinh(), CHUA_CO_BAI);
  for (const b of bang) {
    const con = [b.chuaCoBai && `${b.chuaCoBai} món dạy thứ chưa có bài`, b.chuaLam].filter(Boolean).join(' · ');
    console.log(`${String(b.gan).padStart(4)}/${String(b.tong).padEnd(4)} ${b.nhom}${con ? `  (${con})` : ''}`);
  }
  const gan = bang.reduce((s, b) => s + b.gan, 0);
  const tong = bang.reduce((s, b) => s + b.tong, 0);
  console.log(`\n${gan}/${tong} món có mã bài.`);
  for (const l of loi) console.error(`LỖI  ${l}`);
  console.log(`${loi.length} lỗi`);
  process.exit(loi.length ? 1 : 0);
}
