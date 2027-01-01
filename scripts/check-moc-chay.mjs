#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MD = readFileSync(join(ROOT, 'AGENTS.md'), 'utf8');
const so = (s) => Number(s.replace(/[\s ]/g, ''));

const KIEM = {
  frontend: {
    nhan: 'ca test frontend',
    lenh: 'node scripts/dem-ca-test.mjs',
    cwd: '.',
    bang: () => {
      const m = MD.match(/test:unit[^|\n]*?\*\*([\d  ]+) ca\*\*/);
      return m ? { ca: so(m[1]) } : null;
    },
    bang2: () => {
      const m = MD.match(/check-moc-chay[^|\n]*?frontend ([\d  ]+)/);
      return m ? { ca: so(m[1]) } : null;
    },
    doc: (ra) => {
      const m = /^(\d+) tệp · (\d+) ca đạt · (\d+) trượt$/m.exec(ra);
      if (!m) return null;
      const phanRa = {};
      for (const [, t, c] of ra.matchAll(/([a-z0-9-]+) (\d+)(?= ·| =)/g)) phanRa[t] = Number(c);
      return { ca: Number(m[2]), truot: Number(m[3]), soTep: Number(m[1]), phanRa };
    },
    themLuat: (that) => {
      const k = /Phân rã hiện tại, ĐO chứ không cộng tay:([\s\S]*?)= (\d+)\./.exec(MD);
      if (!k) return 'không còn khối "Phân rã hiện tại, ĐO chứ không cộng tay:" trong '
        + 'AGENTS.md. Đổi CHỮ của khối thì sửa cổng này — im lặng xanh ở đây là cổng rỗng.';
      const bang = {};
      for (const [, t, c] of k[1].matchAll(/([a-z0-9-]+) (\d+)(?= ·|\s*$)/g)) bang[t] = Number(c);
      const loi = [];
      const tongBang = Object.values(bang).reduce((a, b) => a + b, 0);
      if (tongBang !== Number(k[2]))
        loi.push(`khối phân rã cộng ra ${tongBang} nhưng tự ghi tổng ${k[2]}`);
      if (Number(k[2]) !== that.ca)
        loi.push(`tổng của khối phân rã ghi ${k[2]}, bộ chạy ra ${that.ca}`);
      for (const [t, c] of Object.entries(that.phanRa))
        if (!(t in bang)) loi.push(`tệp \`${t}\` (${c} ca) KHÔNG có trong khối phân rã`);
        else if (bang[t] !== c) loi.push(`\`${t}\`: khối ghi ${bang[t]}, chạy ra ${c}`);
      for (const t of Object.keys(bang))
        if (!(t in that.phanRa)) loi.push(`khối phân rã khai \`${t}\` mà không còn tệp nào tên đó`);
      if (!loi.length) return null;
      return `${loi.length} lệch ở DÒNG PHÂN RÃ (chạy \`node scripts/dem-ca-test.mjs\` rồi `
        + `dán lại cả khối):\n     ${loi.slice(0, 12).join('\n     ')}`
        + (loi.length > 12 ? `\n     … và ${loi.length - 12} dòng nữa` : '');
    },
  },
  backend: {
    nhan: 'ca test backend',
    lenh: 'npx jest --ci --runInBand',
    cwd: '.',
    bang: () => {
      const m = MD.match(/\*\*(\d+) bộ, ([\d  ]+) ca\*\*/);
      return m ? { bo: Number(m[1]), ca: so(m[2]) } : null;
    },
    bang2: () => {
      const m = MD.match(/check-moc-chay[^|\n]*?backend (\d+) bộ\/([\d  ]+)/);
      return m ? { bo: Number(m[1]), ca: so(m[2]) } : null;
    },
    doc: (ra) => {
      const dong = (nhan) => (ra.match(new RegExp(`${nhan}:([^\\n]*\\d+ total)`)) || [])[1];
      const lay = (s, chu) => Number((s.match(new RegExp(`(\\d+) ${chu}`)) || [])[1] || 0);
      const b = dong('Test Suites');
      const c = dong('Tests');
      if (!b || !c || !/\d+ passed/.test(b) || !/\d+ passed/.test(c)) return null;
      return {
        bo: lay(b, 'passed') + lay(b, 'failed'),
        ca: lay(c, 'passed') + lay(c, 'failed'),
        truot: lay(c, 'failed'),
      };
    },
  },
  e2e: {
    nhan: 'ca e2e Playwright',
    lenh: 'npm run test:e2e',
    cwd: 'frontend',
    bang: () => {
      const m = MD.match(/test:e2e[^|\n]*?\*\*([\d  ]+) ca\*\*/);
      return m ? { ca: so(m[1]) } : null;
    },
    bang2: () => {
      const m = MD.match(/check-moc-chay[^|\n]*?e2e ([\d  ]+)/);
      return m ? { ca: so(m[1]) } : null;
    },
    doc: (ra) => {
      const dat = ra.match(/^\s*(\d+) passed/m);
      const hong = ra.match(/^\s*(\d+) failed/m);
      if (!dat && !hong) return null;
      const d = dat ? Number(dat[1]) : 0;
      const h = hong ? Number(hong[1]) : 0;
      return { ca: d + h, truot: h };
    },
  },
  pyodide: {
    nhan: 'đoạn code pe-da chạy thật trong Pyodide',
    lenh: 'node scripts/pe-da/check-pyodide.mjs',
    cwd: '.',
    luuY: 'bộ này đo thời gian bằng đồng hồ treo tường của MÁY DỰNG, và một bài đã '
      + 'đo được biến thiên 2,9× — nên nó chỉ làm đỏ khi một đoạn chạy LỒNG (quá 2× '
      + 'trần). Nếu đỏ, đó KHÔNG phải máy bận: đọc đúng tên bài rồi xem code của nó.',
    bang: () => {
      const m = MD.match(/check-pyodide\.mjs`[^|\n]*?([\d  ]+) bài, ([\d  ]+) đoạn code/);
      return m ? { bai: so(m[1]), doan: so(m[2]) } : null;
    },
    bang2: () => {
      const m = MD.match(/check-moc-chay[^|\n]*?pyodide ([\d  ]+)\/([\d  ]+)/);
      return m ? { bai: so(m[1]), doan: so(m[2]) } : null;
    },
    doc: (ra) => {
      const m = ra.match(/^(\d+) bài · (\d+) đoạn code · (\d+) đạt · (\d+) hỏng/m);
      return m
        ? { bai: Number(m[1]), doan: Number(m[2]), truot: Number(m[4]) }
        : null;
    },
  },
  practice: {
    nhan: 'ca chấm bài tập pe-da',
    lenh: 'node --experimental-strip-types scripts/pe-da/check-practice.mjs',
    cwd: '.',
    bang: () => {
      const m = MD.match(
        /check-practice\.mjs`[^|\n]*?([\d  ]+) bài, \*\*([\d  ]+) ca đạt\*\*, ([\d  ]+) biến thể/);
      return m ? { bai: so(m[1]), ca: so(m[2]), bienThe: so(m[3]) } : null;
    },
    bang2: () => {
      const m = MD.match(/check-moc-chay[^|\n]*?practice ([\d  ]+)\/([\d  ]+)\/([\d  ]+)/);
      return m ? { bai: so(m[1]), ca: so(m[2]), bienThe: so(m[3]) } : null;
    },
    doc: (ra) => {
      const a = ra.match(/^(\d+) bài tự làm · (\d+) ca chấm · (\d+) đạt/m);
      const b = ra.match(/pha 2 — lời giải SAI: (\d+) biến thể · (\d+) bị đánh trượt đúng/);
      if (!a || !b) return null;
      return {
        bai: Number(a[1]), ca: Number(a[2]), bienThe: Number(b[1]),
        truot: (Number(a[2]) - Number(a[3])) + (Number(b[1]) - Number(b[2])),
      };
    },
  },
  tracer: {
    nhan: 'phép kiểm của bộ ghi vết',
    lenh: `${process.platform === 'win32' ? 'py' : 'python'}`
      + ' -I scripts/tracer/pe_tracer_test.py',
    cwd: '.',
    bang: () => {
      const m = MD.match(/\*\*(\d+) phép kiểm\*\*/);
      return m ? { ca: Number(m[1]) } : null;
    },
    bang2: () => {
      const m = MD.match(/check-moc-chay[^|\n]*?tracer (\d+)/);
      return m ? { ca: Number(m[1]) } : null;
    },
    doc: (ra) => {
      const m = ra.match(/Chạy (\d+) phép kiểm, trượt (\d+)/);
      return m ? { ca: Number(m[1]), truot: Number(m[2]) } : null;
    },
  },
  duongToi: {
    nhan: 'bản đồ tính năng',
    lenh: 'node scripts/check-duong-toi.mjs',
    cwd: '.',
    luuY: 'Ba con số này ĐỔI mỗi lần thêm/bớt một mục trong '
      + '`scripts/ban-do-tinh-nang.mjs`, và một bề mặt chuyển từ tối sang sáng '
      + 'cũng đổi hai trong ba. Sửa bảng mốc nền trong CÙNG commit với bản đồ.',
    bang: () => {
      const m = MD.match(
        /check-duong-toi\.mjs` → \*\*([\d  ]+) mục, ([\d  ]+) có đường tới, ([\d  ]+) còn tối/);
      return m ? { muc: so(m[1]), sang: so(m[2]), toi: so(m[3]) } : null;
    },
    doc: (ra) => {
      const m = ra.match(
        /^(\d+) tính năng · (\d+) có đường tới · (\d+) còn tối · (\d+) lỗi/m);
      if (!m) return null;
      return {
        muc: Number(m[1]), sang: Number(m[2]), toi: Number(m[3]),
        truot: Number(m[4]),
      };
    },
    themLuat: (that) => (that.sang + that.toi === that.muc ? null
      : `bản đồ in ${that.sang} sáng + ${that.toi} tối nhưng tổng là ${that.muc}`
        + ' — một trong ba con số không đọc được, nên phép so BẰNG ở trên không'
        + ' chứng minh gì. Kiểm lại regex của `doc`.'),
  },
  vanphong: {
    nhan: 'bộ văn phong pe-da',
    lenh: `${process.platform === 'win32' ? 'py' : 'python'}`
      + ' -I scripts/pe-da/check_vanphong.py --doi-chieu',
    cwd: '.',
    luuY: 'TL là một luật của chính bộ này, nên một con số TRÔI trong VAN-PHONG.md '
      + 'làm `lỗi` phình lên và mục này sẽ kêu CẢ "bảng ghi sai" — đó là cascade đã '
      + 'khai ở AGENTS.md. Sửa cái GỐC (§1/§2/§8/§11/§12 của VAN-PHONG.md) rồi đo '
      + 'lại, đừng ghi ngay con số mà cổng vừa in.',
    bang: () => {
      const m = MD.match(
        /check_vanphong\.py` → ([\d  ]+) bài, \*\*([\d  ]+) lỗi · ([\d  ]+) cảnh báo\*\*, dồn ở L3 ([\d  ]+)[^|\n]*?· L1 ([\d  ]+)[^|\n]*?· L8 ([\d  ]+)/);
      const r = MD.match(/\*\*([\d  ]+) luật, 0 lỗi\*\*/);
      return m && r
        ? {
          bai: so(m[1]), loi: so(m[2]), canhBao: so(m[3]),
          L3: so(m[4]), L1: so(m[5]), L8: so(m[6]), luat: so(r[1]),
        }
        : null;
    },
    bang2: () => {
      const m = MD.match(/check-moc-chay[^|\n]*?vanphong ([\d  ]+)\/([\d  ]+)/);
      return m ? { loi: so(m[1]), canhBao: so(m[2]) } : null;
    },
    doc: (ra) => {
      const t = ra.match(/^(\d+) bài · (\d+) thuật ngữ · (\d+) lỗi · (\d+) cảnh báo/m);
      const r = ra.match(/^Đối chiếu sổ: (\d+) luật · (\d+) bài · (\d+) lỗi/m);
      const luat = {};
      for (const d of ra.split('\n')) {
        const m = d.match(/^(L\d+|TB|TL|§4-A) +(\d+) +(\d+) /);
        if (m) luat[m[1]] = Number(m[2]);
      }
      if (!t || !r || Object.keys(luat).length < 15) return null;
      return {
        bai: Number(t[1]), loi: Number(t[3]), canhBao: Number(t[4]),
        L3: luat.L3, L1: luat.L1, L8: luat.L8,
        luat: Number(r[1]), truot: Number(r[3]),
        _topBa: Object.entries(luat).sort((a, b) => b[1] - a[1]).slice(0, 3)
          .map(([k]) => k).sort(),
      };
    },
    themLuat: (that) => {
      const mong = ['L1', 'L3', 'L8'];
      if (mong.join() === that._topBa.join()) return null;
      return `hàng mốc nền khai ba luật dồn nhiều lỗi nhất là ${mong.join(' · ')} `
        + `nhưng đo được ${that._topBa.join(' · ')}. Sửa CÂU của hàng đó, đừng chỉ `
        + 'sửa con số: một phép so BẰNG sẽ im lặng khi tên luật đã sai.';
    },
  },
};

const xin = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const ten = xin.length ? xin : Object.keys(KIEM);
const loi = [];
for (const k of ten) {
  const c = KIEM[k];
  if (!c) {
    loi.push(`không biết mục "${k}" — chọn một trong: ${Object.keys(KIEM).join(', ')}`);
    continue;
  }
  const khai = c.bang();
  if (!khai) {
    loi.push(
      `AGENTS.md KHÔNG CÒN DÒNG nào khớp mốc "${c.nhan}". Đổi chữ của hàng đó thì `
      + 'phải sửa cổng này — im lặng xanh ở đây là đúng cách con số 204 sống sót.',
    );
    continue;
  }
  const r = spawnSync(c.lenh, {
    cwd: join(ROOT, c.cwd),
    encoding: 'utf8',
    shell: true,
    maxBuffer: 64 * 1024 * 1024,
  });
  const ra = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
  const that = c.doc(ra);
  if (!that) {
    const duoi = ra.split('\n').filter((d) => d.trim()).slice(-30);
    loi.push(
      `không đọc được số từ \`${c.lenh}\` — mã thoát ${r.status}`
      + `${r.error ? ` · spawn hỏng: ${r.error.message}` : ''}. Mã thoát \`null\` nghĩa `
      + 'là không chạy được LỆNH, không phải bộ test hỏng.'
      + (duoi.length ? `\n── 30 dòng cuối của \`${c.lenh}\` ──\n${duoi.join('\n')}` : ''),
    );
    continue;
  }
  const khai2 = c.bang2 ? c.bang2() : null;
  if (c.bang2 && !khai2) {
    loi.push(
      `AGENTS.md KHÔNG CÒN DÒNG nào khớp BẢN SAO THỨ HAI của mốc "${c.nhan}" `
      + '(hàng "Mốc phải CHẠY mới biết"). Đổi chữ hàng đó thì phải sửa cổng này.',
    );
  }

  const phan = Object.keys(khai).map((f) => `${f} ${khai[f]}/${that[f]}`).join(' · ');
  console.log(`${c.nhan}: bảng/chạy ra → ${phan}`
    + (that.truot ? ` · ${that.truot} TRƯỢT` : ' · 0 trượt'));
  if (that.truot) {
    loi.push(`${c.nhan}: ${that.truot} ca TRƯỢT — con số chỉ đúng khi bộ test xanh.`
      + (c.luuY ? `\n   LƯU Ý: ${c.luuY}` : ''));
  }
  if (c.themLuat) {
    const x = c.themLuat(that);
    if (x) loi.push(`${c.nhan}: ${x}`);
  }
  for (const f of Object.keys(khai)) {
    for (const [nhanBang, ghi] of [
      ['bảng', khai[f]],
      ...(khai2 && f in khai2
        ? [['bản sao ở hàng "Mốc phải CHẠY mới biết"', khai2[f]]] : []),
    ]) {
      if (ghi !== that[f]) {
        const d = that[f] - ghi;
        loi.push(
          `${c.nhan}: ${nhanBang} ghi ${f} = ${ghi}, chạy ra ${that[f]} `
          + `(lệch ${d > 0 ? '+' : ''}${d}). Thêm/bớt thì chạy lệnh, lấy số THẬT, sửa `
          + 'MỌI bản sao trong bảng TRONG CÙNG commit.',
        );
      }
    }
  }
}

{
  const m = MD.match(/check-moc-chay\.mjs` → \*\*(\d+) mục\*\*/);
  const that = Object.keys(KIEM).length;
  if (!m) {
    loi.push(
      'AGENTS.md KHÔNG CÒN DÒNG nào khai SỐ MỤC của cổng này ("N mục"). Đổi chữ '
      + 'hàng đó thì phải sửa cổng này.',
    );
  } else if (Number(m[1]) !== that) {
    loi.push(
      `số mục của chính cổng này: bảng ghi ${m[1]}, đếm ra ${that}. Thêm/bớt một `
      + 'mục thì sửa hàng "Mốc phải CHẠY mới biết" TRONG CÙNG commit.',
    );
  }
}

console.log('\nNGOÀI TẦM cổng này, cố ý (xem chú thích đầu file):');
console.log('   – Backend lint 92 lỗi · Frontend lint 146 cảnh báo. Hai con số đó phải ĐI '
  + 'XUỐNG, nên phép so BẰNG sẽ đỏ ở mỗi đợt dọn — chiều của chúng đã có sổ ngưỡng canh.');
console.log('');
if (loi.length) {
  for (const x of loi) console.log(`LỖI: ${x}`);
  console.log(`\n${loi.length} lỗi`);
  process.exitCode = 1;
} else {
  console.log('0 lỗi');
}
