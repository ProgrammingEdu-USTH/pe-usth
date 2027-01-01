#!/usr/bin/env node
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const GOC = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const doc = (p) => readFileSync(p, 'utf8');

const AGENTS = doc(join(GOC, 'AGENTS.md'));
const GOI = JSON.parse(doc(join(GOC, 'scripts', 'pe-da', 'out', 'lessons.json')));
const BAI = GOI.lessons ?? GOI;
const noiDung = (x) => x.content_json ?? x;

function liet(thuMuc, duoi) {
  const ra = [];
  const di = (d) => {
    let muc;
    try {
      muc = readdirSync(d);
    } catch {
      return;
    }
    for (const m of muc) {
      const p = join(d, m);
      if (statSync(p).isDirectory()) di(p);
      else if (duoi.some((e) => m.endsWith(e))) ra.push(p);
    }
  };
  di(thuMuc);
  return ra;
}

const dem = { manDoc: 0, tracNghiem: 0, luyenTap: 0, baiTap: 0, ca: 0, phut: 0 };
const mode = {};
const module_ = new Set();
for (const x of BAI) {
  const s = noiDung(x);
  dem.manDoc += (s.step_1?.read ?? []).length;
  dem.tracNghiem += (s.step_2?.mcq ?? []).length;
  dem.luyenTap += (s.step_2?.practice ?? []).length;
  const t = (s.step_4?.tests ?? []).length;
  if (t) {
    dem.baiTap += 1;
    dem.ca += t;
  }
  dem.phut += x.estimated_minutes ?? 0;
  if (x.module != null) module_.add(x.module);
  mode[x._mode ?? '-'] = (mode[x._mode ?? '-'] ?? 0) + 1;
}

const FE = join(GOC, 'frontend');
const doDuoc = {
  bai: BAI.length,
  module: module_.size,
  manDoc: dem.manDoc,
  tracNghiem: dem.tracNghiem,
  luyenTap: dem.luyenTap,
  baiTap: dem.baiTap,
  ca: dem.ca,
  phut: dem.phut,
  pyodide: mode.pyodide ?? 0,
  honHop: mode.mixed ?? 0,
  trenMay: mode.local ?? 0,
  tepTest: liet(join(FE, 'e2e', 'unit'), ['.test.mjs']).length,
  cssModule: liet(join(FE, 'src'), ['.module.css']).length,
};

try {
  const ra = JSON.parse(
    execFileSync(process.execPath, [join(GOC, 'scripts', 'check-doi-hoi.mjs'), '--json'], {
      encoding: 'utf8',
    }),
  );
  doDuoc.coDoi = ra.coDoi;
  doDuoc.tongKhoi = ra.tong;
} catch {
  doDuoc.coDoi = NaN;
  doDuoc.tongKhoi = NaN;
}

const chayJson = (tep) => {
  try {
    return JSON.parse(execFileSync(process.execPath, [join(GOC, 'scripts', tep), '--json'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }));
  } catch (e) {
    if (e && typeof e.stdout === 'string' && e.stdout.trim()) return JSON.parse(e.stdout);
    throw e;
  }
};
try {
  const ra = chayJson('check-da-nap.mjs');
  doDuoc.khopDaNap = ra.coBienNhan
    ? ra.tong - (ra.chuaNap?.length ?? 0) - (ra.chuaTungNap?.length ?? 0)
    : 0;
} catch {
  doDuoc.khopDaNap = NaN;
}

const demCa = (tep) => {
  const v = readFileSync(join(GOC, 'scripts', tep), 'utf8');

  const soDat = (v.match(/^\s*dat\(/gm) ?? []).length;
  if (soDat) return soDat;

  const cong = v.match(/CA\.length \+ CA_IM_LANG\.length \+ (\d+)/);
  if (!cong) return NaN;
  const demMang = (ten) => {
    const i = v.indexOf(`const ${ten} = [`);
    if (i < 0) return 0;
    let sau = 1;
    let soMuc = 0;
    let dangTrongMuc = false;
    for (let j = v.indexOf('[', i) + 1; j < v.length && sau > 0; j += 1) {
      const c = v[j];
      if (c === '[' || c === '{') {
        sau += 1;
        if (sau === 2) dangTrongMuc = true;
      } else if (c === ']' || c === '}') {
        sau -= 1;
        if (sau === 1 && dangTrongMuc) {
          soMuc += 1;
          dangTrongMuc = false;
        }
      }
    }
    return soMuc;
  };
  return demMang('CA') + demMang('CA_IM_LANG') + Number(cong[1]);
};
doDuoc.caPerf = demCa('check-perf.mjs');
doDuoc.caFigures = demCa('check-figures.mjs');

const DOI_CHIEU = [
  ['bai', /\*\*(\d+) bài, \d+ module\*\*/, 'số bài pe-da'],
  ['module', /\*\*\d+ bài, (\d+) module\*\*/, 'số module'],
  ['manDoc', /\*\*\d+ bài, \d+ module\*\*, ([\d\s ]+?) màn đọc/, 'số màn đọc'],
  ['tracNghiem', /\*\*([\d\s ]+?) câu trắc nghiệm\*\*/, 'số câu trắc nghiệm'],
  ['luyenTap', /([\d\s ]+?) câu luyện tập/, 'số câu luyện tập'],
  ['baiTap', /\*\*(\d+) bài tập được chấm \/ \d+ ca\*\*/, 'số bài tập được chấm'],
  ['ca', /\*\*\d+ bài tập được chấm \/ (\d+) ca\*\*/, 'số ca chấm'],
  ['caDat', /\*\*(\d+) ca đạt\*\*/, 'số ca chấm (bản sao ở hàng "pe-da chấm BÀI TẬP")'],
  ['phut', /ca\*\*, ([\d\s ]+?) phút;/, 'tổng thời lượng (phút)'],
  ['pyodide', /; (\d+) bài chạy trong trình duyệt/, 'số bài chạy trong trình duyệt'],
  ['honHop', /bài chạy trong trình duyệt \/ (\d+) hỗn hợp/, 'số bài hỗn hợp'],
  ['tenMayBoQua', /(\d+) trên máy/, 'số bài chạy trên máy'],
  ['tepTest', /\*\*\d+ ca\*\* \/ (\d+) tệp, tất cả đạt/, 'số tệp test frontend'],
  ['cssModule', /\*\*(\d+) CSS module trong `src\/`\*\*/, 'số CSS module trong src/'],
  ['coDoi', /\*\*(\d+)\/\d+ khối \(\d+,\d+%\) có một lời đòi\*\*/, 'số khối có lời đòi'],
  ['tongKhoi', /\*\*\d+\/(\d+) khối \(\d+,\d+%\) có một lời đòi\*\*/, 'tổng khối code màn đọc'],
  ['caPerf', /check-perf\.mjs` → (\d+) ca/, 'số ca của bộ đo độ hiệu quả'],
  ['caFigures', /check-figures\.mjs` → (\d+) ca/, 'số ca của bộ xuất hình'],
  ['khopDaNap', /\| Đã nạp DB chưa \|[^|\n]*?(\d+)\/\d+ (?:bài )?khớp/, 'số bài khớp biên nhận nạp DB'],
  ['mucDoiChieu', /check-moc-nen\.mjs` → \*\*(\d+) mục đối chiếu được\*\*/, 'số mục cổng này đối chiếu'],
];
const ANH_XA = { tenMayBoQua: 'tenMay', caDat: 'ca' };
doDuoc.mucDoiChieu = DOI_CHIEU.length;
doDuoc.tenMay = doDuoc.trenMay ?? doDuoc.tenMay ?? mode.local ?? 0;

const loi = [];
const bang = [];
for (const [khoa, re, ten] of DOI_CHIEU) {
  const m = AGENTS.match(re);
  if (!m) {
    loi.push(
      `KHÔNG CÒN DÒNG: không tìm thấy "${ten}" trong bảng mốc nền — bảng đã đổi ` +
        `chữ, hoặc mục này bị xoá. Sửa regex trong check-moc-nen.mjs cho khớp, ` +
        `đừng để cổng im lặng.`,
    );
    continue;
  }
  const ghi = Number(m[1].replace(/[\s ]/g, ''));
  const that = doDuoc[ANH_XA[khoa] ?? khoa];
  bang.push([ten, ghi, that]);
  if (ghi !== that) {
    loi.push(
      `LỆCH: ${ten} — bảng ghi ${ghi}, đo được ${that}. Sửa AGENTS.md (và nhớ ` +
        `rằng con số đó là TÍN HIỆU DỪNG của vòng lặp, không phải chú thích).`,
    );
  }
}

const KHONG_KIEM_DUOC = [
  'Backend test · Backend lint · Frontend lint · Frontend unit · tracer — đều ' +
    'phải CHẠY một bộ mới biết, nên chúng nằm ngoài cổng này. Đổi chúng thì vẫn ' +
    'phải tự đo.',
  'Hàng "pe-da bảng từng bước" (số khối đủ điều kiện / bỏ qua) — con số đó chỉ ' +
    'build.py in ra lúc dựng, không nằm trong out/. Nó từng ghi 356/300 khi thật ' +
    'là 359/303.',
  'Các con số của pe-v4 (48 bài / 427 ca) — gói đó không còn xuất bản và bản ' +
    'dựng của nó không nằm trong đường đi hằng ngày.',
];

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ doDuoc, bang, loi, khongKiemDuoc: KHONG_KIEM_DUOC }, null, 2));
} else {
  console.log(`Mốc nền: ${bang.length}/${DOI_CHIEU.length} mục đối chiếu được`);
  for (const [ten, ghi, that] of bang) {
    console.log(`   ${ghi === that ? '·' : '✗'} ${ten}: bảng ${ghi} / đo ${that}`);
  }
  console.log('\nNGOÀI TẦM cổng này (phải tự đo):');
  for (const m of KHONG_KIEM_DUOC) console.log(`   – ${m}`);
  for (const m of loi) console.error(`LỖI: ${m}`);
  console.log(loi.length ? `\n${loi.length} lỗi` : '\n0 lỗi');
}
process.exit(loi.length ? 1 : 0);
