// Một lệnh, một bảng: chẩn đoán của Đấu trường đúng tới đâu trên bài sai THẬT của sinh viên. Định nghĩa: DAC-TA.md.
//
//   node scripts/chan-doan-that/do.mjs            đo hết và ghi ket-qua/bang.md + bang.json (khoảng 2 phút; lần đầu tải 6 MB)
//   node scripts/chan-doan-that/do.mjs --kiem     đo lại rồi so với bảng đã commit; lệch thì thoát 1
//   node scripts/chan-doan-that/do.mjs --in       chỉ in bảng đã commit, không cần mạng
//   node scripts/chan-doan-that/do.mjs --de is_prime,get_names    đo vài đề, không ghi
//
// Không in, không ghi mã của sinh viên nào ra khỏi .du-lieu/.
import { execFileSync, fork } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DE_THAT, deCua, ghep } from './de.mjs';
import { tongHop, bangMd, lechMoc } from './tong-hop.mjs';

const DAY = dirname(fileURLToPath(import.meta.url));
const TEP = join(DAY, '.du-lieu', 'bai.json');
const co = (t) => { const i = process.argv.indexOf(t); return i < 0 ? null : process.argv[i + 1] ?? ''; };

/** Đo mọi bài sai của một đề. Mỗi bài ra một dòng số, không kèm mã. */
export async function doDe(ten, bai, { G, C, S }) {
  const de = deCua(ten), khuon = { kieu: de.kieu, vao: de.vao, ra: null }, r = S.rng(2412);
  // Bài thử của đề: các ca của máy chấm gốc rồi thêm cho đủ 12, cùng số bài thử với đề của trang
  const thu = [...DE_THAT[ten].biet];
  for (let i = 0; thu.length < 12 && i < 200; i++) { const v = S.sinh(de, r); if (!thu.some((x) => JSON.stringify(x) === JSON.stringify(v))) thu.push(v); }
  const [mau] = await G.soi([de.giai], khuon, thu);
  if (mau.kq.some((x) => x.json === undefined)) throw new Error(`Lời giải mẫu của ${ten} báo lỗi: ${JSON.stringify(mau.kq)}`);
  de.thu = thu.map((v, i) => [v, JSON.parse(mau.kq[i].json)]);
  const ra = [];
  for (const b of bai) {
    const code = ghep(ten, b.code), t0 = performance.now(), x = { de: ten, soDong: b.soDong, dongSua: b.dongSua, dongBan: b.dongBan };
    ra.push(x);
    let kq;
    try { kq = await C.chamBai(de, code, G.soi, 7); } catch (e) { x.loai = e.code ?? 'loi'; continue; }
    x.loai = kq.loai;
    if (kq.loai !== 'sai') continue;
    x.msCham = performance.now() - t0;
    const [[a], [m]] = (await G.soi([code, de.giai], khuon, [kq.ca.vao])).map((k) => k.kq);
    x.ca = !S.nhuNhau(a, m);
    x.lonPE = S.coLon(kq.ca.vao);
    x.loiCoDong = !!(kq.ca.cua.loi && kq.ca.cua.dong && kq.ca.cua.dong <= b.code.split('\n').length); // trang in lỗi Python kèm dòng ngay ở ví dụ
    const [cua] = await G.soi([code], khuon, thu);
    const sai = thu.findIndex((_, i) => !S.nhuNhau(cua.kq[i], mau.kq[i]));
    x.lonThu = sai < 0 ? null : S.coLon(thu[sai]);
    const loi = cua.kq.find((k) => k.loi && k.loi !== 'KhongDung' && k.dong > 0);
    x.dongPython = loi ? (loi.dong <= b.code.split('\n').length ? [loi.dong] : []) : null;
    x.kieu = kq.vi ? 'noi-kieu' : null;
    if (kq.vi) continue; // trang nói luôn kiểu sai, người học không cần bấm "Vì sao?" thêm
    const t1 = performance.now();
    try {
      const s = await C.timChoSua(de, code, G.soi, G.suaMotCho, 11);
      const dong = s.dong.filter((d) => b.cacDong.includes(d)); // phần nối đứng sau mã gốc, chỉ vào đó là vô nghĩa
      if (dong.length) { x.kieu = 'chi-dong'; x.dong = dong; x.loi = s.loi; }
    } catch (e) { x.suaLoi = e.code ?? 'loi'; }
    x.msSua = performance.now() - t1;
  }
  return ra;
}

if (process.argv[2] === '--mot-phan') {
  const m = await import('./python.mjs');
  const { sai } = JSON.parse(readFileSync(TEP, 'utf8'));
  process.on('message', async (viec) => {
    if (!viec) { await m.dongHet(); process.exit(0); }
    process.send(await doDe(viec.de, sai.filter((b) => b.de === viec.de).filter((_, i) => i % viec.chia === viec.phan), m));
  });
  process.send('san-sang');
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--in')) { console.log(readFileSync(join(DAY, 'ket-qua', 'bang.md'), 'utf8')); process.exit(0); }
  const ds = (co('--de') ?? Object.keys(DE_THAT).join()).split(',');
  const py = process.env.PYTHON ?? (process.platform === 'win32' ? 'py' : 'python3');
  const chuanBi = JSON.parse(execFileSync(py, ['-W', 'ignore', join(DAY, 'chuan_bi.py'), ds.join()], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }));
  const viec = ds.flatMap((de) => Array.from({ length: 4 }, (_, phan) => ({ de, phan, chia: 4 })));
  const bai = [];
  const so = Math.max(1, Math.min(Number(process.env.SO_LUONG) || availableParallelism() - 1, 6));
  await Promise.all(Array.from({ length: so }, () => new Promise((ok, no) => {
    const con = fork(fileURLToPath(import.meta.url), ['--mot-phan'], { execArgv: ['--no-warnings'] });
    con.on('message', (m) => { if (m !== 'san-sang') bai.push(...m); con.send(viec.shift() ?? null); });
    con.on('exit', (ma) => (ma ? no(new Error(`tiến trình đo thoát ${ma}`)) : ok()));
  })));
  const kq = tongHop(bai, chuanBi);
  const md = bangMd(kq);
  console.log(md);
  if (process.argv.includes('--kiem')) {
    const loi = lechMoc(kq, JSON.parse(readFileSync(join(DAY, 'ket-qua', 'bang.json'), 'utf8')));
    console.log(loi.length ? `LỆCH bảng đã commit: ${loi.join('; ')}` : 'Khớp bảng đã commit.');
    process.exit(loi.length ? 1 : 0);
  }
  if (co('--de') === null) {
    if (!existsSync(join(DAY, 'ket-qua'))) mkdirSync(join(DAY, 'ket-qua'));
    writeFileSync(join(DAY, 'ket-qua', 'bang.md'), md);
    writeFileSync(join(DAY, 'ket-qua', 'bang.json'), JSON.stringify(kq, null, 1) + '\n');
  }
  writeFileSync(join(DAY, '.du-lieu', 'tung-bai.json'), JSON.stringify(bai));
}
