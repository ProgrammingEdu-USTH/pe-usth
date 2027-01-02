#!/usr/bin/env node
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const TRAN_DONG_IN = 30;

function thamSo(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const ten = a.slice(2);
    if (ten === 've-head' || ten === 'im') o[ten] = true;
    else {
      o[ten] = argv[i + 1];
      i += 1;
    }
  }
  return o;
}

function so(s) {
  return Number(String(s).replace(/\s/g, ''));
}

const KHUON = [
  {
    bo: 'jest',
    re: /^Tests:[^\n]*?(\d+) total[ \t]*$/gm,
    doc: (m, ra) => {
      const t = /^Tests:[^\n]*?(\d+) failed/m.exec(ra);
      return { tong: so(m[1]), do: t ? so(t[1]) : 0 };
    },
  },
  {
    bo: 'node --test',
    re: /^[^\n]*?\btests[ \t]+(\d+)[ \t]*$/gm,
    doc: (m, ra) => {
      const f = /^[^\n]*?\bfail[ \t]+(\d+)[ \t]*$/m.exec(ra);
      return f ? { tong: so(m[1]), do: so(f[1]) } : null;
    },
  },
  {
    bo: 'ratchet văn phong',
    re: /^Đối chiếu sổ: [\d\s]+ luật · ([\d\s]+) bài · ([\d\s]+) lỗi[ \t]*$/gm,
    doc: (m) => ({ tong: so(m[1]), do: so(m[2]) }),
  },
  {
    bo: 'check_vanphong.py',
    re: /^([\d\s]+) bài · [\d\s]+ thuật ngữ · ([\d\s]+) lỗi · [\d\s]+ cảnh báo[ \t]*$/gm,
    doc: (m) => ({ tong: so(m[1]), do: so(m[2]) }),
  },
  {
    bo: 'check.py',
    re: /^([\d\s]+) bài · ([\d\s]+) lỗi · [\d\s]+ cảnh báo/gm,
    doc: (m) => ({ tong: so(m[1]), do: so(m[2]) }),
  },
  {
    bo: 'check-pyodide.mjs',
    re: /^([\d\s]+) bài · ([\d\s]+) đoạn code · [\d\s]+ đạt · ([\d\s]+) hỏng/gm,
    doc: (m) => ({ tong: so(m[2]), do: so(m[3]) }),
  },
  {
    bo: 'check-practice.mjs',
    re: /^[\d\s]+ bài tự làm · ([\d\s]+) ca chấm · ([\d\s]+) đạt/gm,
    doc: (m) => ({ tong: so(m[1]), do: so(m[1]) - so(m[2]) }),
  },
  {
    bo: 'cổng .mjs',
    re: /^(?:[^\n]*·[^\n·]*)?([\d\s]+) lỗi[ \t]*$/gm,
    doc: (m) => ({ tong: null, do: so(m[1]) }),
  },
];

export function docSoDo(ra) {
  for (const k of KHUON) {
    k.re.lastIndex = 0;
    const khop = [...ra.matchAll(k.re)];
    if (khop.length === 0) continue;
    if (khop.length > 1) {
      return null;
    }
    const r = k.doc(khop[0], ra);
    if (!r) continue;
    if (r.tong === 0) return null;
    return { ...r, bo: k.bo };
  }
  return null;
}

function dongCuoi(s, n = TRAN_DONG_IN) {
  return s.split(/\r?\n/).filter(Boolean).slice(-n).join('\n');
}

function noiDungSeed(o, goc) {
  if (o['ve-head']) {
    const tienTo = execFileSync('git', ['rev-parse', '--show-prefix'], {
      encoding: 'utf8',
    }).trim();
    const duong = `${tienTo}${o.tep}`.replace(/\\/g, '/');
    return execFileSync('git', ['show', `HEAD:${duong}`], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  }
  const cu = o['cu-tep'] ? readFileSync(o['cu-tep'], 'utf8') : o.cu;
  const moi = o['moi-tep'] ? readFileSync(o['moi-tep'], 'utf8') : (o.moi ?? '');
  if (cu === undefined) {
    throw new Error('thiếu --cu / --cu-tep / --ve-head');
  }
  const n = goc.split(cu).length - 1;
  if (n !== 1) {
    throw new Error(
      `GIEO TRƯỢT: chuỗi cần thay khớp ${n} chỗ, phải đúng 1. `
      + 'Khớp 0 chỗ KHÔNG phải "0 đỏ" — nó nghĩa là phép gieo không vào được '
      + `tệp. Chuỗi: ${JSON.stringify(cu.slice(0, 80))}`,
    );
  }
  return goc.split(cu).join(moi);
}

export function chayMot(o) {
  if (!o.tep) throw new Error('thiếu --tep');
  if (!o.lenh) throw new Error('thiếu --lenh');

  const goc = readFileSync(o.tep, 'utf8');
  let khoiPhuc = false;
  try {
    const seed = noiDungSeed(o, goc);
    if (seed === goc) {
      throw new Error(
        'GIEO VÔ HIỆU: nội dung sau khi gieo GIỐNG Y nguyên bản, nên không có '
        + 'khiếm khuyết nào được gieo. Đây KHÔNG phải "0 đỏ".'
        + (o['ve-head']
          ? ` Tệp ${o.tep} không khác HEAD — thay đổi cần ablate đã được commit `
            + 'rồi, nên hãy gieo bằng `--cu-tep`/`--moi-tep`, hoặc so với một '
            + 'commit trước đó.'
          : ''),
      );
    }
    writeFileSync(o.tep, seed);
    const r = spawnSync(o.lenh, { shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    writeFileSync(o.tep, goc);
    khoiPhuc = true;

    const ra = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
    const kq = docSoDo(ra);
    if (!kq) {
      const vi = r.error ? `\n   lỗi spawn: ${r.error.message}` : '';
      throw new Error(
        'KHÔNG ĐỌC ĐƯỢC SỐ CA — đây KHÔNG phải "0 đỏ".\n'
        + `   mã thoát: ${r.status} (mã thoát null nghĩa là không chạy được LỆNH, `
        + 'không phải bộ test hỏng)' + vi
        + `\n   ${TRAN_DONG_IN} dòng cuối của lệnh:\n${dongCuoi(ra)}`,
      );
    }
    if (r.status !== null) {
      const xanh = kq.do === 0;
      if (xanh !== (r.status === 0)) {
        throw new Error(
          `LỆNH TỰ NÓI NGƯỢC: đọc ra "${kq.do} đỏ" nhưng mã thoát ${r.status}. `
          + `Đây KHÔNG phải "${kq.do} đỏ".\n`
          + '   Hai nguyên nhân đã gặp: (a) bộ kiểm in một con số rồi thoát ngược '
          + 'lại nó; (b) lệnh in LẠI đầu ra của một lệnh con, nên con số đọc được '
          + 'là của cổng TRONG chứ không phải lời phán của cổng NGOÀI — thêm một '
          + 'khuôn cho cổng ngoài, đừng nới phép kiểm này.\n'
          + `   ${TRAN_DONG_IN} dòng cuối của lệnh:\n${dongCuoi(ra)}`,
        );
      }
    }
    return kq;
  } finally {
    if (!khoiPhuc) {
      writeFileSync(o.tep, goc);
      console.log(`   (đã phục hồi ${o.tep} sau khi lệnh ném)`);
    }
  }
}

function main() {
  const o = thamSo(process.argv.slice(2));

  if (o['tu-so']) {
    const so = JSON.parse(readFileSync(o['tu-so'], 'utf8'));
    let loi = 0;
    for (const m of so.chieu) {
      try {
        const k = chayMot({ ...m, lenh: m.lenh ?? so.lenh });
        const mong = m.mongDoi;
        const dat = mong === undefined || k.do === mong;
        if (!dat) loi += 1;
        console.log(
          `${dat ? '✓' : '✗'} ${m.ten}: ${k.do} đỏ`
          + (k.tong === null ? ' (khuôn không in tổng)' : ` / ${k.tong} ca`)
          + (mong === undefined ? '' : ` (mong đợi ${mong})`),
        );
      } catch (e) {
        loi += 1;
        console.log(`✗ ${m.ten}: ${e.message}`);
      }
    }
    console.log(`\n${so.chieu.length} chiều · ${loi} chiều không như khai`);
    process.exitCode = loi ? 1 : 0;
    return;
  }

  try {
    const k = chayMot(o);
    console.log(
      `${k.do} đỏ`
      + (k.tong === null ? ' (khuôn không in tổng)' : ` / ${k.tong} ca`)
      + ` (${k.bo})`,
    );
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('scripts/ablate.mjs')) {
  main();
}
