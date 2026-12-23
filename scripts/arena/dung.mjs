// DỰNG ĐỀ CHO ĐẤU TRƯỜNG: scripts/arena/{de,cau}.mjs  ->  frontend/public/goc-hoc/may-tinh/arena/de-theo-bai.js
//
//   node scripts/arena/dung.mjs            dựng lại
//   node scripts/arena/dung.mjs --check    thoát 1 nếu tệp đã commit không khớp nguồn (CI)
//
// Người soạn viết đề và lời giải. Mọi thứ còn lại là kết quả của việc CHẠY mã trong đúng bản Pyodide mà trình duyệt dùng, qua
// đúng harness và đúng soi.js của trang:
//   · đề cần những bài nào: đọc cây cú pháp của lời giải, đối chiếu bảng khai-niem.mjs;
//   · kết quả của ví dụ và bài thử;
//   · các bản sai một chỗ, loại bản nào không khác lời giải ở đầu vào hợp lệ nào;
//   · đầu vào nhỏ nhất làm mỗi bản sai lộ ra, và tỉ lệ đầu vào ngẫu nhiên làm nó lộ ra;
//   · bộ bài thử nhỏ mà bắt được MỌI bản sai đó;
//   · đáp án đúng và đáp án nhiễu của câu "Đoán kết quả";
//   · đề đấu với người thật (src/arena/problems) cần những bài nào, từ lời giải ở online.json -> src/arena/problems/can-bai.json.
// Đề hỏng ở bất kỳ bước nào thì không dựng được, nên không có đề nào tới người chơi mà chưa qua hết các bước này.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { DE } from './de.mjs';
import { CAU } from './cau.mjs';
import { DAY, DAY_KHAC } from './khai-niem.mjs';
import { giangCho } from './giang.mjs';
import { MUC_TIEU_DE } from './muc-tieu.mjs';

const GOC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ARENA = path.join(GOC, 'frontend/public/goc-hoc/may-tinh/arena');
const RA = path.join(ARENA, 'de-theo-bai.js');
const RA_ONLINE = path.join(GOC, 'src/arena/problems/can-bai.json');
const PYODIDE = path.join(GOC, 'frontend/public/pyodide/v314.0.7/');
const nap = (f) => import(pathToFileURL(f).href);

const { rng, sinh, coLon, timNhoNhat, nhuNhau, saiKhuon, hienPy, gon } = await nap(path.join(ARENA, 'soi.js'));
const { HARNESS_PY } = await nap(path.join(ARENA, 'harness.js'));
const { HARNESS_BAI_PY } = await nap(path.join(ARENA, 'harness-bai.js'));

const SO_BAI_THU = 9;   // bài thử ẩn mỗi đề (ngoài ba ví dụ)
const SO_NGAU_NHIEN = 400;
const TRAN_BAT = 4;     // bản sai giữ lại cho chế độ "Bắt lỗi" mỗi đề

/* ---------- Python: đúng bản mà trang dùng ---------- */
const { loadPyodide } = await nap(path.join(PYODIDE, 'pyodide.mjs'));
const py = await loadPyodide({ indexURL: PYODIDE, stdout: () => {}, stderr: () => {} });
// phan-tich.py và harness đứng ở hai không gian tên riêng: harness gỡ mô-đun và đặt giới hạn đệ quy cho mã người học
const nsPT = py.toPy({}), nsH = py.toPy({});
py.runPython(readFileSync(new URL('./phan-tich.py', import.meta.url), 'utf8'), { globals: nsPT });
py.runPython(HARNESS_PY + HARNESS_BAI_PY, { globals: nsH });
const goi = (ns, ten) => { const f = ns.get(ten); return (...a) => JSON.parse(f(...a)); };
const khaiNiem = goi(nsPT, '_pe_khai_niem'), dotBien = goi(nsPT, '_pe_dot_bien'), hangSo = goi(nsPT, '_pe_hang_so'), chayIn = goi(nsPT, '_pe_chay_in');
const soi = goi(nsH, '_soi');

const loi = [];
const bao = (ma, chu) => loi.push(`${ma}: ${chu}`);

/* ---------- bài nào dạy gì ---------- */
const LESSONS = JSON.parse(readFileSync(path.join(GOC, 'scripts/pe-da/out/lessons.json'), 'utf8')).lessons;
const BAI = LESSONS.filter((l) => /^PY\d\d$/.test(l.lesson_code)).map((l) => ({ ma: l.lesson_code, so: l.sort_order, ten: l.title.replace(/^PY\d\d · /, '') }));
const thu = Object.fromEntries(BAI.map((b, i) => [b.ma, i]));
const DAY_O = {};
{
  const khoiMa = function* (v) {
    if (Array.isArray(v)) for (const x of v) yield* khoiMa(x);
    else if (v && typeof v === 'object') {
      if (typeof v.code === 'string') yield v.code;
      if (typeof v.solutionCode === 'string') yield v.solutionCode;
      for (const x of Object.values(v)) yield* khoiMa(x);
    }
  };
  for (const [ma, ds] of Object.entries(DAY)) {
    const bai = LESSONS.find((l) => l.lesson_code === ma);
    const co = new Set();
    for (const c of khoiMa(bai?.content_json)) { try { Object.keys(khaiNiem(c)).forEach((k) => co.add(k)); } catch { /* khối lệnh shell */ } }
    for (const k of ds) {
      if (!co.has(k)) bao(ma, `bảng khai-niem.mjs nói bài này dạy "${k}" nhưng mã của bài không có`);
      if (DAY_O[k]) bao(ma, `"${k}" đã khai ở ${DAY_O[k]}`);
      DAY_O[k] = ma;
    }
  }
  for (const [k, { bai, chu }] of Object.entries(DAY_KHAC)) {
    if (chu && !JSON.stringify(LESSONS.find((l) => l.lesson_code === bai)?.content_json).includes(chu)) bao(bai, `không tìm thấy câu "${chu}" mà khai-niem.mjs dẫn`);
    DAY_O[k] = bai;
  }
}
/** Các bài mà mã này cần tới, xếp theo thứ tự học. */
function canBai(ma, code) {
  const ra = new Set();
  for (const k of Object.keys(khaiNiem(code))) {
    if (!DAY_O[k]) bao(ma, `dùng "${k}", chưa bài nào trong bảng khai-niem.mjs dạy`);
    else ra.add(DAY_O[k]);
  }
  return [...ra].sort((a, b) => thu[a] - thu[b]);
}
function kiemBai(d, code) {
  const can = canBai(d.ma, code);
  if (!(d.bai in thu)) { bao(d.ma, `bài ${d.bai} không có trong giáo trình`); return can; }
  const som = can.filter((b) => thu[b] > thu[d.bai]);
  if (som.length) bao(d.ma, `gắn bài ${d.bai} mà mã cần tới ${som.join(', ')}`);
  if (!can.includes(d.bai)) bao(d.ma, `gắn bài ${d.bai} mà mã không dùng gì của bài đó`);
  return can;
}

/* ---------- đề ---------- */
// Sau năm đầu vào chạy mãi, harness bỏ qua phần còn lại (`bo`). Đầu vào bị bỏ qua là CHƯA BIẾT đúng sai, không phải là sai.
const khacNhau = (x, d) => !x.bo && !nhuNhau(x, d);
const dongKhac = (a, b) => { const x = a.split('\n'), y = b.split('\n'); return Math.max(1, y.findIndex((d, i) => d !== x[i]) + 1); };
const giong = (a, b) => a.every((x, i) => nhuNhau(x, b[i]) && !!x.loi === !!b[i].loi);
/** [đầu vào, kết quả, cách viết]: cách viết chỉ có khi JSON không giữ được (bộ, 12.0). */
const capThu = (v, k) => { const g = gon(k); return hienPy(g) === k.hien ? [v, g] : [v, g, k.hien]; };

async function dungDe(d) {
  const kieu = d.ra ? 'dong' : 'ham';
  const khuon = JSON.stringify({ kieu, vao: d.vao, ra: d.ra });
  const chay = (code, ds) => soi(JSON.stringify([code]), khuon, JSON.stringify(ds))[0].kq;
  const can = kiemBai(d, d.giai);
  const [k0] = soi(JSON.stringify([d.giai]), khuon, '[]');
  if (k0.t !== 'defined') { bao(d.ma, `lời giải không chạy: ${k0.message}`); return null; }

  const moc = [...new Set(hangSo(d.giai))];
  const de = { ...d, moc };
  for (const v of d.viDu) d.vao.forEach((k, i) => { const s = saiKhuon(k, v[i]); if (s) bao(d.ma, `ví dụ ${JSON.stringify(v)} sai khuôn: ${s}`); });

  const r = rng(20261223);
  const ngau = Array.from({ length: SO_NGAU_NHIEN }, () => sinh(de, r));
  ngau.forEach((v) => d.vao.forEach((k, i) => { const s = saiKhuon(k, v[i]); if (s) bao(d.ma, `soi.js sinh ra ${JSON.stringify(v)} sai khuôn: ${s}`); }));
  const dung = chay(d.giai, ngau);
  const hong = dung.findIndex((x) => x.loi);
  if (hong >= 0) bao(d.ma, `lời giải lỗi ở ${JSON.stringify(ngau[hong])}: ${dung[hong].loi}`);
  const viDuDung = chay(d.giai, d.viDu);

  /* bản sai: tự động rồi tới viết tay; viết tay đứng trước vì là lỗi người ta hay mắc */
  const ungVien = [
    ...d.loi.map((l) => ({ ma: 'tu-viet', ...l, dong: dongKhac(d.giai, l.code) })),
    ...dotBien(d.giai).map((m) => ({ ...m, ...giangCho(m, d.bai) })),
  ];
  const sai = [];
  for (const m of ungVien) {
    if (/dòng \d/i.test(m.giang)) bao(d.ma, `lời giảng nhắc số dòng, mà ở chế độ Viết mã nó nói về mã của người chơi: ${m.giang}`);
    if (thu[m.on] > thu[d.bai]) bao(d.ma, `lỗi "${m.giang}" dẫn về bài ${m.on} mà người chơi chưa học`);
    const kq = chay(m.code, ngau);
    if (!kq) { if (m.ma === 'tu-viet') bao(d.ma, `bản sai viết tay không chạy: ${m.code}`); continue; }
    const biet = kq.filter((x) => !x.bo).length, lo = kq.filter((x, i) => khacNhau(x, dung[i])).length;
    if (!lo) { if (m.ma === 'tu-viet') bao(d.ma, `bản sai viết tay không khác lời giải: ${m.code}`); continue; }
    if (lo === ngau.length) { if (m.ma === 'tu-viet') bao(d.ma, `bản sai viết tay sai ở mọi đầu vào, không có gì để tìm: ${m.code}`); continue; }
    if (sai.some((s) => giong(s.kq, kq))) continue; // cùng hành vi với một bản đã có
    const soSai = async (ds) => { const a = chay(d.giai, ds), b = chay(m.code, ds); return ds.map((_, i) => khacNhau(b[i], a[i])); };
    const nho = await timNhoNhat(de, d.viDu, soSai, { hat: 7 });
    // Chạy lại một mình: đây là gợi ý cuối cùng của chế độ Bắt lỗi, chỉ sai thì người chơi mất lòng tin vào cả đề
    if (!nho || !(await soSai([nho]))[0]) { bao(d.ma, `đầu vào nhỏ nhất ${JSON.stringify(nho)} không làm lộ bản sai: ${m.code}`); continue; }
    sai.push({ ...m, kq, nho, ti: lo / biet, quaViDu: chay(m.code, d.viDu).every((x, i) => nhuNhau(x, viDuDung[i])) });
  }
  if (!sai.length) bao(d.ma, 'không có bản sai nào, chế độ Bắt lỗi sẽ trống');

  /* bài thử: mỗi bản sai một đầu vào nhỏ nhất làm nó lộ, rồi thêm đầu vào ngẫu nhiên cho đủ */
  const khoa = (v) => JSON.stringify(v), coRoi = new Set(d.viDu.map(khoa)), thuThem = [];
  const them = (v) => { if (!coRoi.has(khoa(v))) { coRoi.add(khoa(v)); thuThem.push(v); } };
  sai.forEach((s) => them(s.nho));
  const raDaCo = new Map();
  ngau.map((v, i) => [v, khoa(dung[i].json)]).sort((a, b) => coLon(a[0]) - coLon(b[0])).forEach(([v, k]) => { if (!raDaCo.has(k)) raDaCo.set(k, []); raDaCo.get(k).push(v); });
  // Lần lượt mỗi kết quả khác nhau một đầu vào, để không có bộ thử mà đáp án nào cũng là True
  for (let vong = 0; thuThem.length < SO_BAI_THU && vong < 40; vong++) for (const ds of raDaCo.values()) if (ds[vong] && thuThem.length < SO_BAI_THU) them(ds[vong]);
  const tatCa = [...d.viDu, ...thuThem];
  const kqGiaiTatCa = chay(d.giai, tatCa), mongDoi = kqGiaiTatCa.map(gon);

  /* bản sai cho chế độ Bắt lỗi: ưu tiên bản qua được cả ba ví dụ, rồi tới bản khó lộ hơn */
  const bat = sai.filter((s) => !s.chiGiang).sort((a, b) => b.quaViDu - a.quaViDu || (b.ma === 'tu-viet') - (a.ma === 'tu-viet') || a.ti - b.ti).slice(0, TRAN_BAT);
  // Mã người chơi phải ĐỌC cũng chỉ được dùng thứ đã học, không riêng gì lời giải
  for (const s of bat) { const som = canBai(d.ma, s.code).filter((b) => thu[b] > thu[d.bai]); if (som.length) bao(d.ma, `bản sai cần tới ${som.join(', ')}: ${s.code}`); }
  const loiRa = sai.map((s) => {
    const ra = chay(s.code, tatCa);
    // Ví dụ hiện ở chế độ Bắt lỗi là những đầu vào bản sai VẪN đúng: không có thì đề cho sẵn đáp án
    // Ngắn cỡ ví dụ của đề cho dễ đọc, và hai ví dụ khác kết quả nhau nếu được.
    const vua = khoa(d.viDu[0]).length, lech = (v) => Math.abs(khoa(v).length - vua);
    const dungO = [...d.viDu, ...ngau.slice().sort((a, b) => lech(a) - lech(b))].filter((v, i, ds) => ds.findIndex((x) => khoa(x) === khoa(v)) === i);
    const kqDungO = chay(s.code, dungO), kqGiai = chay(d.giai, dungO);
    const qua = dungO.flatMap((v, i) => (nhuNhau(kqDungO[i], kqGiai[i]) ? [i] : []));
    const viDu = [qua[0], qua.find((i) => kqGiai[i].json !== kqGiai[qua[0]].json) ?? qua[1]].filter((i) => i !== undefined).map((i) => dungO[i]);
    return {
      ma: s.ma, dong: s.dong, giang: s.giang, on: s.on,
      khac: Object.fromEntries(ra.map((x, i) => [i, x]).filter(([i, x]) => !nhuNhau(x, { json: JSON.stringify(mongDoi[i]) })).map(([i, x]) => [i, gon(x)])),
      ...(bat.includes(s) && viDu.length ? { // sai ở gần như mọi đầu vào thì không có gì để tìm
         code: s.code, ti: Math.round(s.ti * 1000) / 1000, ca: { vao: s.nho, cua: chay(s.code, [s.nho])[0], can: chay(d.giai, [s.nho])[0] }, viDu: viDu.map((v) => capThu(v, chay(d.giai, [v])[0])) } : {}),
    };
  });
  for (const [i, l] of loiRa.entries()) if (!Object.keys(l.khac).length) bao(d.ma, `bộ bài thử không bắt được bản sai: ${sai[i].giang}`);
  return { ma: d.ma, bai: d.bai, can, ten: d.ten, de: d.de, ...mucTieuCua(d.ma), kieu, vao: d.vao, ...(d.ra ? { ra: d.ra } : {}), giai: d.giai, moc, thu: tatCa.map((v, i) => capThu(v, kqGiaiTatCa[i])), soViDu: d.viDu.length, loi: loiRa };
}

/* ---------- câu đoán kết quả ---------- */
function dungCau(c) {
  kiemBai(c, c.code);
  const kq = chayIn(c.code);
  if (kq.loi) { bao(c.ma, `đoạn mã lỗi: ${kq.loi}`); return null; }
  const chon = [];
  for (const [code, vi] of c.nham) {
    const x = chayIn(code);
    if (x.loi) { bao(c.ma, `đáp án nhiễu lỗi (${x.loi}): ${code}`); continue; }
    if (x.ra === kq.ra) { bao(c.ma, `đáp án nhiễu trùng đáp án đúng: ${code}`); continue; }
    if (chon.some((y) => y.ra === x.ra)) { bao(c.ma, `hai đáp án nhiễu trùng nhau: ${x.ra}`); continue; }
    chon.push({ ra: x.ra, vi });
  }
  if (chon.length !== 3) bao(c.ma, `cần đúng ba đáp án nhiễu, có ${chon.length}`);
  return { ma: c.ma, bai: c.bai, code: c.code, dung: kq.ra, nham: chon };
}

/* ---------- đề đấu với người thật: cần những bài nào ---------- */
const ONLINE = JSON.parse(readFileSync(new URL('./online.json', import.meta.url), 'utf8'));
const canOnline = Object.fromEntries(Object.entries(ONLINE).map(([id, dong]) => {
  const can = canBai(id, dong.join('\n'));
  if (!can.includes('PY16')) bao(id, 'đề trực tuyến nào cũng viết hàm solve nên phải cần PY16');
  return [id, can];
}));

/* ---------- mục tiêu trong khảo sát: đề nào gần với mục tiêu nào ---------- */
const KHOA_TINH = { database: 'Database', machine_learning: 'Machine Learning' };
const DOC = JSON.parse(readFileSync(path.join(GOC, 'frontend/src/lib/doc-courses.json'), 'utf8'));
function baiVeSau(ma) {
  const l = LESSONS.find((x) => x.lesson_code === ma);
  if (l) return `bài ${l.sort_order}`;
  for (const [khoa, ten] of Object.entries(KHOA_TINH)) {
    const no = DOC[khoa].modules.flatMap((m) => m.lessons).find((x) => x.code === ma)?.no;
    if (no) return `bài ${no} khoá ${ten}`;
  }
  return null;
}
function mucTieuCua(ma) {
  const ra = {};
  for (const [g, [bai, cau]] of Object.entries(MUC_TIEU_DE[ma] ?? {})) {
    const cho = baiVeSau(bai);
    if (!cho) bao(ma, `muc-tieu.mjs dẫn tới bài ${bai} không có trong giáo trình`);
    ra[g] = [bai, `${cau} (${cho})`];
  }
  return Object.keys(ra).length ? { mucTieu: ra } : {};
}

/* ---------- chạy ---------- */
for (const ds of [DE, CAU]) { const m = ds.map((d) => d.ma); m.filter((x, i) => m.indexOf(x) !== i).forEach((x) => bao(x, 'trùng mã')); }
const de = [];
for (const d of DE) de.push(await dungDe(d));
const cau = CAU.map(dungCau);
for (const ma of Object.keys(MUC_TIEU_DE)) if (!DE.some((d) => d.ma === ma)) bao(ma, 'muc-tieu.mjs nêu đề không có');
if (loi.length) { console.error(`KHÔNG DỰNG ĐƯỢC, ${loi.length} lỗi:\n  ${loi.join('\n  ')}`); process.exit(1); }

const dong = (ten, ds) => `export const ${ten} = [\n${ds.map((x) => `  ${JSON.stringify(x)},`).join('\n')}\n];\n`;
const tep = `// TỆP SINH RA bởi scripts/arena/dung.mjs. Đừng sửa tay: sửa scripts/arena/{de,cau}.mjs rồi chạy lại.\n${dong('BAI', BAI)}${dong('DE', de)}${dong('CAU', cau)}`;
const soLoi = de.reduce((s, d) => s + d.loi.length, 0), soBat = de.reduce((s, d) => s + d.loi.filter((l) => l.code).length, 0);
console.log(`${de.length} đề · ${soLoi} bản sai (${soBat} dùng cho Bắt lỗi) · ${de.reduce((s, d) => s + d.thu.length, 0)} bài thử · ${cau.length} câu · ${new Set([...de, ...cau].map((x) => x.bai)).size} bài học · ${Math.round(tep.length / 1024)} KB`);
const tepOnline = `{\n${Object.entries(canOnline).map(([id, can]) => `  "${id}": [${can.map((b) => `"${b}"`).join(', ')}]`).join(',\n')}\n}\n`;
for (const [f, moi] of [[RA, tep], [RA_ONLINE, tepOnline]]) {
  if (!process.argv.includes('--check')) { writeFileSync(f, moi); continue; }
  let cu = '';
  try { cu = readFileSync(f, 'utf8').replace(/\r\n/g, '\n'); } catch { /* chưa dựng lần nào */ }
  if (cu !== moi) { console.error(`${path.basename(f)} KHÔNG khớp nguồn. Chạy: node scripts/arena/dung.mjs`); process.exit(1); }
  console.log(`${path.basename(f)} khớp nguồn.`);
}
process.exit(0);
