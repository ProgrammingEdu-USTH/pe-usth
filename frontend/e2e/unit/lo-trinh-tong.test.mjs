// BẢN ĐỒ TOÀN KHOÁ (/lo-trinh): đồ thị phải khớp nội dung bài, không ô đè nhau, không đường nào xuyên ô.
//
// VÌ SAO CÓ CỔNG NÀY. Thầy cố vấn đòi lộ trình dạng đồ thị có rẽ nhánh và học song song, và cạnh nối phải
// có căn cứ. Cạnh được đối chiếu với chính nội dung bài: Python (`before[]` ở course.json), Database và nâng
// cao (dòng "Điều kiện trước" / "Đã học" đầu mỗi bài), Machine Learning (`prereq` ở studio-lessons.json).
// Bản đồ chỉ được BỎ cạnh thừa (đã có đường đi khác), không được đảo thứ tự hay làm mất một quan hệ.
// Hình học xếp tay: thêm một nút là dễ đè ô hay cho một đường chạy xuyên ô mà không ai thấy cho tới khi mở trang.
//
// Nguồn ở `scripts/` không lên Vercel; thiếu thì các ca đối chiếu bị bỏ qua (CI chạy trên cả cây repo).
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

import { RONG, laneX, oBiXuyen, taoDoThi } from '../../src/lib/lo-trinh/do-thi.ts';
import { MUC } from '../../src/lib/lo-trinh/backend.ts';
import { DU_AN, KHUNG, TAM, baiCuaManh, xepVong } from '../../src/lib/lo-trinh/du-an.ts';
import {
  BO_QUA, NGOAI_DU_LIEU, NUT, NUT_THEO_ID, SAP_CO, baiCuaNut, goiYHocTiep, hocSongSong, moDuongToi, tienDoNut,
} from '../../src/lib/lo-trinh/tong.ts';

const goc = (p) => new URL(`../../../${p}`, import.meta.url);
const doc = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const CURRICULA = JSON.parse(doc('src/lib/curricula.json')).CURRICULA;
const DOC = JSON.parse(doc('src/lib/doc-courses.json'));

/** Giáo trình theo học phần, đúng dạng trang dựng: Python đánh số chạy suốt khoá. */
const GIAO_TRINH = (() => {
  let no = 0;
  const python = CURRICULA.python_advanced.modules.map((m) => m.lessons.map((dong) => {
    const at = dong.indexOf(' · ');
    return { code: dong.slice(0, at).trim(), no: ++no, ten: dong.slice(at + 3).trim() };
  }));
  const tinh = (id) => DOC[id].modules.map((m) => m.lessons.map((l) => ({ code: l.code, no: l.no, ten: l.title })));
  return {
    python_advanced: { module: python },
    database: { module: tinh('database') },
    database_advanced: { module: tinh('database_advanced') },
    machine_learning: { module: tinh('machine_learning') },
  };
})();
const SO_MODULE = Object.fromEntries(Object.entries(GIAO_TRINH).map(([k, v]) => [k, v.module.length]));

const cha = (id) => [...NUT_THEO_ID[id].can, ...(NUT_THEO_ID[id].nen ?? [])];
const tienBoi = (id, thu = new Set()) => { for (const c of cha(id)) if (!thu.has(c)) { thu.add(c); tienBoi(c, thu); } return thu; };

// ───────────────────────── cấu trúc ─────────────────────────

test('mọi học phần của bốn khoá thuộc ĐÚNG một nút (không sót, không trùng)', () => {
  for (const [khoa, so] of Object.entries(SO_MODULE)) {
    const dem = new Map();
    for (const n of NUT.filter((x) => x.khoa === khoa)) for (const p of n.phan) dem.set(p, (dem.get(p) ?? 0) + 1);
    for (let p = 1; p <= so; p++) assert.equal(dem.get(p), 1, `${khoa}: học phần ${p} thuộc ${dem.get(p) ?? 0} nút`);
    assert.equal(dem.size, so, `${khoa}: nút trỏ học phần không có`);
  }
});

test('id nút không trùng nhau, không trùng mục của bản đồ Backend, và mọi cạnh trỏ nút có thật', () => {
  const ids = NUT.map((n) => n.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.ok(!Object.hasOwn(MUC, id), `id "${id}" trùng mục Backend: liên kết cũ /lo-trinh#${id} sẽ mơ hồ`);
  for (const n of NUT) for (const c of cha(n.id)) assert.ok(NUT_THEO_ID[c], `${n.id} → ${c}: không có nút`);
});

test('cha luôn ở hàng trên con (nên đồ thị không có vòng), và đồ thị có đủ rẽ nhánh, hợp nhánh, song song', () => {
  for (const n of NUT) for (const c of cha(n.id)) assert.ok(NUT_THEO_ID[c].hang < n.hang, `${c} (hàng ${NUT_THEO_ID[c].hang}) phải trên ${n.id} (hàng ${n.hang})`);
  const vao = NUT.filter((n) => n.vao);
  assert.ok(vao.length >= 2 && vao.every((n) => n.can.length === 0), 'cần ít nhất hai điểm vào không điều kiện');
  for (const n of NUT.filter((x) => x.can.length === 0 && !x.vao && !(x.nen ?? []).length)) assert.fail(`${n.id}: không có điều kiện nào mà cũng không phải điểm vào`);
  const gocDen = (id) => !cha(id).length || cha(id).some(gocDen);
  assert.ok(NUT.every((n) => gocDen(n.id)));
  const con = (id) => NUT.filter((n) => n.can.includes(id)).length;
  assert.ok(NUT.some((n) => con(n.id) >= 2), 'không có nút rẽ nhánh');
  assert.ok(NUT.some((n) => n.can.length >= 2), 'không có nút hợp nhánh');
  const theoHang = new Map();
  for (const n of NUT) theoHang.set(n.hang, (theoHang.get(n.hang) ?? 0) + 1);
  assert.ok([...theoHang.values()].some((v) => v >= 4), 'không có hàng nào học song song được từ bốn nhánh');
  assert.ok(NUT.some((n) => hocSongSong(n.id).length > 0));
});

test('nút nào cũng có lời giải thích, ít nhất hai điều "học xong bạn làm được", và bài thực hành trỏ tệp có thật', () => {
  for (const n of NUT) {
    assert.ok(n.ten.trim() && n.moTa.trim().length >= 40, `${n.id}: thiếu tên hoặc lời giải thích`);
    assert.ok(n.ketQua.length >= 2 && n.ketQua.every((k) => k.trim().length >= 12), `${n.id}: cần ≥2 điều làm được`);
    for (const t of n.thucHanh ?? []) {
      assert.match(t.href, /^\/(quan-may#ep\d+|lab-sql\/ad01\.html|static\/courses\/[\w/.-]+\.html)$/, `${n.id}: đường dẫn thực hành lạ ${t.href}`);
      if (!t.href.includes('#')) assert.ok(existsSync(new URL(`../../public${t.href}`, import.meta.url)), `${n.id}: thiếu tệp ${t.href}`);
    }
  }
  assert.equal(SAP_CO.length, 3);
});

// ───────────────────────── khớp nội dung bài ─────────────────────────

const CO_NGUON = existsSync(goc('scripts/pe-da/source/course.json')) && existsSync(goc('scripts/pe-doc/source/database/S07.md'));

/** Cặp học phần phụ thuộc suy ra từ nội dung bài: [{ tu: [khoa, no], den: [khoa, no], bai: số bài }]. */
function suyRa() {
  const cap = new Map();
  const them = (a, b) => { if (a[0] === b[0] && a[1] === b[1]) return; const k = `${a}→${b}`; cap.set(k, { tu: a, den: b, bai: (cap.get(k)?.bai ?? 0) + 1 }); };

  // Python: before[] của từng bài; mỗi nhóm trong course.json là một học phần theo thứ tự.
  const c = JSON.parse(readFileSync(goc('scripts/pe-da/source/course.json'), 'utf8'));
  assert.equal(c.groups.length, SO_MODULE.python_advanced, 'course.json và giáo trình lệch số học phần Python');
  const hocPhan = new Map(c.groups.flatMap((g, i) => g.ids.map((id) => [id, i + 1])));
  for (const l of c.lessons) for (const b of l.before) if (hocPhan.has(b)) them(['python_advanced', hocPhan.get(b)], ['python_advanced', hocPhan.get(l.id)]);

  // Database và nâng cao: dòng "Điều kiện trước:" / "Đã học:" ở đầu bài.
  const maHocPhan = new Map();
  for (const khoa of ['database', 'database_advanced']) DOC[khoa].modules.forEach((m, i) => m.lessons.forEach((l) => maHocPhan.set(l.code, [khoa, i + 1])));
  const mo = (s) => { const m = /^([A-Z]+)(\d+)\s*[-–]\s*(?:[A-Z]+)?(\d+)$/.exec(s); return m ? Array.from({ length: +m[3] - +m[2] + 1 }, (_, k) => `${m[1]}${String(+m[2] + k).padStart(m[2].length, '0')}`) : [s]; };
  for (const khoa of ['database', 'database_advanced']) {
    for (const m of DOC[khoa].modules) for (const l of m.lessons) {
      const dau = readFileSync(goc(`scripts/pe-doc/source/${khoa}/${l.code}.md`), 'utf8').split('\n').slice(0, 6).join(' ');
      const kq = /(Điều kiện trước|Đã học):\s*([^.]*?)(?:\.\s|$)/.exec(dau);
      if (!kq) continue;
      for (const tok of kq[2].split(/[,;]|\bvà\b/)) for (const ma of mo(tok.trim())) {
        if (maHocPhan.has(ma)) them(maHocPhan.get(ma), maHocPhan.get(l.code));
      }
    }
  }

  // Machine Learning: `prereq` của từng bài, bài thứ i có mã ML{i}.
  const sl = JSON.parse(readFileSync(goc('scripts/pe-doc/source/machine_learning/studio-lessons.json'), 'utf8')).lessons;
  const maML = new Map();
  DOC.machine_learning.modules.forEach((m, i) => m.lessons.forEach((l) => maML.set(l.code, i + 1)));
  const tim = (o, ra = []) => { if (Array.isArray(o)) o.forEach((x) => tim(x, ra)); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === 'prereq' && typeof v === 'string') ra.push(v); else tim(v, ra); } return ra; };
  sl.forEach((b, i) => {
    const ma = `ML${String(i + 1).padStart(2, '0')}`;
    for (const chuoi of tim(b)) for (const tok of chuoi.split(/[,;]/)) if (maML.has(tok.trim())) them(['machine_learning', maML.get(tok.trim())], ['machine_learning', maML.get(ma)]);
  });
  return [...cap.values()];
}
const nutCua = (khoa, no) => NUT.find((n) => n.khoa === khoa && n.phan.includes(no)).id;

test('mọi quan hệ "học trước" suy ra từ nội dung bài đều nằm trong bản đồ (trừ hai chiều ngược đã khai)', { skip: !CO_NGUON }, () => {
  const cap = suyRa();
  const theoKhoa = (k) => cap.filter((x) => x.tu[0] === k && x.den[0] === k).length;
  assert.ok(theoKhoa('python_advanced') >= 18, `chỉ suy ra ${theoKhoa('python_advanced')} cặp Python: bộ đọc nguồn hỏng?`);
  assert.ok(theoKhoa('database') >= 30 && theoKhoa('database_advanced') >= 15 && theoKhoa('machine_learning') >= 6, 'bộ đọc nguồn Database/ML hỏng');
  assert.ok(cap.some((x) => x.tu[0] === 'database' && x.den[0] === 'database_advanced'), 'không thấy cạnh Database → nâng cao');
  const boQua = new Set(BO_QUA.map(([a, b]) => `${a}→${b}`));
  const sai = [];
  for (const { tu, den, bai } of cap) {
    const a = nutCua(...tu), b = nutCua(...den);
    if (a === b) continue;
    if (boQua.has(`${a}→${b}`)) continue;
    if (!tienBoi(b).has(a)) sai.push(`${tu.join(' M')} → ${den.join(' M')} (${bai} bài): ${a} phải đứng trước ${b}`);
  }
  assert.deepEqual(sai, [], `bản đồ làm mất ${sai.length} quan hệ có trong bài`);
  for (const [a, b, lyDo] of BO_QUA) {
    assert.ok(lyDo.length > 20 && NUT_THEO_ID[a] && NUT_THEO_ID[b], `BO_QUA ${a}→${b}: thiếu lý do hoặc nút`);
    assert.ok(cap.some((x) => nutCua(...x.tu) === a && nutCua(...x.den) === b), `BO_QUA ${a}→${b} không còn trong dữ liệu: bỏ khỏi danh sách`);
  }
});

test('mỗi cạnh vẽ ra hoặc suy được từ bài, hoặc nằm trong NGOAI_DU_LIEU kèm lý do', { skip: !CO_NGUON }, () => {
  const cap = suyRa();
  const coTrucTiep = new Set(cap.map((x) => `${nutCua(...x.tu)}→${nutCua(...x.den)}`));
  const ngoai = new Set(NGOAI_DU_LIEU.map(([a, b]) => `${a}→${b}`));
  const la = [];
  for (const n of NUT) for (const c of cha(n.id)) {
    // cạnh trực tiếp, hoặc đường tắt/đường gom thay cho cạnh có trong bài (c đứng cùng chuỗi tổ tiên với đầu mút)
    const tt = coTrucTiep.has(`${c}→${n.id}`);
    const bacCau = [...coTrucTiep].some((k) => { const [a, b] = k.split('→'); return b === n.id && (a === c || tienBoi(a).has(c) || tienBoi(c).has(a)); });
    if (!tt && !bacCau && !ngoai.has(`${c}→${n.id}`)) la.push(`${c} → ${n.id}`);
  }
  assert.deepEqual(la, [], 'cạnh không có căn cứ trong bài và chưa khai ở NGOAI_DU_LIEU');
  for (const [a, b, lyDo] of NGOAI_DU_LIEU) {
    assert.ok(lyDo.length >= 3 && cha(b).includes(a), `NGOAI_DU_LIEU ${a}→${b}: không còn là cạnh của bản đồ`);
  }
});

// ───────────────────────── bài của nút và tiến độ ─────────────────────────

test('bài của mọi nút phân giải được; mỗi bài của bốn khoá nằm trong đúng một nút', () => {
  const dem = new Map();
  for (const n of NUT) {
    const bai = baiCuaNut(n, GIAO_TRINH);
    assert.ok(bai.length >= 2, `${n.id}: ít bài quá`);
    for (const b of bai) {
      assert.equal(b.href, `/lesson/${b.khoa}?lesson=${b.no - 1}`);
      dem.set(`${b.khoa}:${b.no}`, (dem.get(`${b.khoa}:${b.no}`) ?? 0) + 1);
    }
  }
  const tong = Object.values(GIAO_TRINH).reduce((s, g) => s + g.module.flat().length, 0);
  assert.equal(dem.size, tong, 'có bài không thuộc nút nào');
  assert.ok([...dem.values()].every((v) => v === 1));
  assert.throws(() => baiCuaNut({ ...NUT[0], id: 'x', phan: [99] }, GIAO_TRINH), /không có trong/);
});

test('tiến độ theo bài đã học thật; gợi ý học tiếp là nút chưa xong mà mọi nút "cần" đã xong', () => {
  const bai = Object.fromEntries(NUT.map((n) => [n.id, baiCuaNut(n, GIAO_TRINH)]));
  const tinhTien = (daHoc) => Object.fromEntries(NUT.map((n) => [n.id, tienDoNut(bai[n.id], daHoc)]));
  const hoc = (...ids) => new Set(ids.flatMap((id) => bai[id].map((b) => `${b.khoa}:${b.no}`)));

  let t = tinhTien(new Set());
  assert.ok(Object.values(t).every((x) => x.trangThai === 'chua' && x.xong === 0));
  assert.deepEqual([...goiYHocTiep(t)].sort(), ['db-bat-dau', 'py-nen'], 'lúc chưa học gì chỉ gợi hai điểm vào');

  const mot = new Set([`python_advanced:${bai['py-nen'][0].no}`]);
  assert.equal(tinhTien(mot)['py-nen'].trangThai, 'dang');
  assert.equal(tinhTien(mot)['py-nen'].xong, 1);
  assert.deepEqual([...goiYHocTiep(tinhTien(mot))].sort(), ['db-bat-dau', 'py-nen'], 'mới học dở thì vẫn gợi học tiếp nút đó');

  t = tinhTien(hoc('py-nen'));
  assert.equal(t['py-nen'].trangThai, 'xong');
  const g = goiYHocTiep(t);
  assert.ok(g.has('py-numpy') && g.has('py-ung-dung') && g.has('db-bat-dau'), `gợi ý ${[...g]}`);
  assert.ok(!g.has('py-nen') && !g.has('py-pandas') && !g.has('ml-co-so'), 'không gợi nút còn thiếu điều kiện');

  // nút chỉ có "nên" (khoá nâng cao) chỉ sáng khi nút "nên" xong
  const gy = goiYHocTiep(tinhTien(hoc('db-du-an')));
  assert.ok(gy.has('adb-lap-luan') && gy.has('adb-thiet-ke') && gy.has('adb-storage'));
  assert.ok(!goiYHocTiep(tinhTien(new Set())).has('adb-lap-luan'), 'khoá nâng cao không được sáng khi chưa học Database');
});

test('"học song song" và "mở đường tới" đọc đúng từ đồ thị', () => {
  assert.ok(hocSongSong('py-truc-quan').includes('py-ung-dung'));
  assert.ok(hocSongSong('py-ung-dung').includes('py-truc-quan'));
  assert.ok(!hocSongSong('py-pandas').includes('py-numpy'), 'tổ tiên không phải song song');
  assert.deepEqual(moDuongToi('py-pandas').sort(), ['py-truc-quan', 'py-ung-dung']);
  assert.ok(moDuongToi('py-numpy').includes('ml-co-so'));
});

// ───────────────────────── hình học ─────────────────────────

const DO_THI = taoDoThi(NUT, SAP_CO);
const MOI = [...DO_THI.o, ...DO_THI.sapCo];

test('không ô nào đè nhau hay lòi khỏi giấy; làn đặt đúng toạ độ', () => {
  const x = (a, b) => a.x < b.x + b.w + 4 && b.x < a.x + a.w + 4 && a.y < b.y + b.h + 4 && b.y < a.y + a.h + 4;
  for (let i = 0; i < MOI.length; i++) {
    assert.ok(MOI[i].x >= 0 && MOI[i].x + MOI[i].w <= RONG && MOI[i].y >= 0, `${MOI[i].id} lòi khỏi giấy`);
    for (const b of MOI.slice(i + 1)) assert.ok(!x(MOI[i], b), `${MOI[i].id} đè ${b.id}`);
  }
  assert.equal(DO_THI.o.find((o) => o.id === 'py-nen').x, Math.round(laneX(0.5) * 10) / 10);
  assert.equal(DO_THI.o.length, NUT.length);
  assert.ok(DO_THI.cao > 1500 && DO_THI.rong === RONG);
});

test('khung của khoá bao đủ nút của nó và không đè nút khoá khác', () => {
  assert.equal(DO_THI.khung.length, 4);
  for (const k of DO_THI.khung) {
    for (const o of DO_THI.o.filter((q) => q.khoa === k.khoa)) assert.ok(o.x >= k.x && o.x + o.w <= k.x + k.w && o.y >= k.y + 40 && o.y + o.h <= k.y + k.h, `${o.id} lòi khỏi khung ${k.khoa}`);
    for (const o of DO_THI.o.filter((q) => q.khoa !== k.khoa)) assert.ok(!(o.x < k.x + k.w && o.x + o.w > k.x && o.y < k.y + k.h && o.y + o.h > k.y), `${o.id} nằm trong khung ${k.khoa}`);
  }
  const f = DO_THI.khungSapCo;
  for (const s of DO_THI.sapCo) assert.ok(s.x >= f.x && s.x + s.w <= f.x + f.w);
});

test('mỗi cạnh có đường vẽ, mũi tên đúng đầu con, và KHÔNG đường nào xuyên qua ô khác', () => {
  const soCanh = NUT.reduce((s, n) => s + n.can.length + (n.nen ?? []).length, 0);
  assert.equal(DO_THI.canh.length, soCanh);
  for (const c of DO_THI.canh) {
    const con = DO_THI.o.find((o) => o.id === c.den);
    assert.deepEqual(c.mui, [con.x + con.w / 2, con.y].map((v) => Math.round(v * 10) / 10), `${c.tu}→${c.den}: mũi tên lệch đầu con`);
    assert.match(c.d, /^M[\d.]+ [\d.]+/);
    assert.equal(oBiXuyen(c, MOI), null, `${c.tu} → ${c.den} xuyên qua ô ${oBiXuyen(c, MOI)}`);
    for (const [px, py] of c.diem) assert.ok(px >= 0 && px <= RONG && py >= 0 && py <= DO_THI.cao, `${c.tu}→${c.den}: ra ngoài giấy`);
  }
  assert.ok(DO_THI.canh.some((c) => c.sangKhoa), 'phải có cạnh nối giữa các khoá');
  assert.ok(DO_THI.canh.some((c) => c.loai === 'nen') && DO_THI.canh.some((c) => c.loai === 'can'));
  // đường qua rãnh có thật (kiểm chứng rằng bộ dò xuyên ô có việc để làm)
  assert.ok(DO_THI.canh.some((c) => (c.d.match(/Q/g) ?? []).length >= 2), 'không có đường nào đi theo rãnh: ca này không đo gì');
});

test('bộ dò xuyên ô thật sự bắt: một đường cắt ngang ô thì báo', () => {
  const o = DO_THI.o.find((q) => q.id === 'py-pandas');
  const gia = { tu: 'a', den: 'b', loai: 'can', sangKhoa: false, d: '', mui: [0, 0], diem: [[o.x + 20, o.y - 10], [o.x + 20, o.y + 20], [o.x + 20, o.y + o.h + 10]] };
  assert.equal(oBiXuyen(gia, MOI), 'py-pandas');
});

// ───────────────────────── nối vào trang ─────────────────────────

test('bản đồ Backend chuyển sang /lo-trinh/backend và liên kết cũ /lo-trinh#<mục Backend> vẫn tới đúng chỗ', () => {
  const trang = doc('src/app/lo-trinh/page.tsx'), backend = doc('src/app/lo-trinh/backend/page.tsx'), view = doc('src/components/lo-trinh/TongView.tsx');
  assert.match(trang, /TongView/);
  assert.match(trang, /idBackend=\{Object\.keys\(MUC\)\}/, 'trang tổng phải đưa danh sách mục Backend vào để chuyển liên kết cũ');
  assert.match(view, /idBackend\.includes\(ma\)\) window\.location\.replace\(`\/lo-trinh\/backend#\$\{ma\}`\)/);
  assert.match(backend, /LoTrinhView/);
  assert.match(doc('src/components/lo-trinh/LoTrinhView.tsx'), /href="\/lo-trinh"/, 'trang Backend phải có đường về bản đồ toàn khoá');
  assert.match(doc('src/app/sitemap.ts'), /'\/lo-trinh\/backend'/);
  assert.match(doc('e2e/mobile-responsive.spec.ts'), /'\/lo-trinh\/backend'/);
  // khoá lưu của bản đồ Backend không đổi: người đã đánh dấu không mất gì
  assert.match(doc('src/lib/lo-trinh/tien-do.ts'), /pe-lo-trinh:backend/);
});

// ───────────────────────── kiểu "project ở giữa" ─────────────────────────

test('bốn project đã chốt, mảnh nào cũng có bài thật hoặc nói thật là chưa có bài kèm đường tự học', () => {
  assert.deepEqual(DU_AN.map((d) => d.ten), ['Báo cáo doanh thu của quán', 'Cơ sở dữ liệu đặt món', 'Dự đoán doanh thu', 'Hệ thống đặt món trọn vẹn']);
  assert.equal(new Set(DU_AN.map((d) => d.id)).size, 4);
  for (const d of DU_AN) {
    assert.ok(d.manh.length >= 6 && d.manh.length <= 10, `${d.id}: ${d.manh.length} mảnh`);
    assert.equal(new Set(d.manh.map((m) => m.id)).size, d.manh.length, `${d.id}: trùng id mảnh`);
    assert.ok(d.manh.filter((m) => m.chot).length <= 1);
    for (const m of d.manh) {
      const bai = baiCuaManh(m, GIAO_TRINH);
      assert.equal(bai.length, (m.bai ?? []).length);
      if (bai.length) {
        assert.ok(m.nut && NUT_THEO_ID[m.nut], `${d.id}/${m.id}: mảnh có bài phải trỏ một nút của bản đồ`);
        const nut = NUT_THEO_ID[m.nut];
        assert.ok(bai.every((b) => b.khoa === nut.khoa), `${d.id}/${m.id}: bài khác khoá với nút ${nut.id}`);
        const baiNut = new Set(baiCuaNut(nut, GIAO_TRINH).map((b) => b.no));
        assert.ok(bai.some((b) => baiNut.has(b.no)), `${d.id}/${m.id}: không bài nào thuộc nút ${nut.id}`);
      } else {
        assert.ok(m.nghe && Object.hasOwn(MUC, m.nghe), `${d.id}/${m.id}: chưa có bài thì phải trỏ tới mục tự học có thật`);
      }
      for (const t of m.thucHanh ?? []) assert.match(t.href, /^\/(quan-may#ep\d+|lab-sql\/ad01\.html|static\/courses\/[\w/.-]+\.html)$/);
    }
  }
  const he = DU_AN.find((d) => d.id === 'he-thong-dat-mon');
  assert.ok(he.manh.filter((m) => !(m.bai ?? []).length).length >= 3, 'project trọn vẹn phải nói thật về các mảnh chưa có bài');
  assert.throws(() => baiCuaManh({ id: 'x', ten: 'x', tu: 'x', bai: [['database', 'ZZ99']] }, GIAO_TRINH), /không có trong/);
});

test('xếp mảnh quanh tâm: không mảnh nào đè nhau hay đè tâm, và nằm trọn trong khung', () => {
  const ove = (a, b) => a.x < b.x + b.w + 6 && b.x < a.x + a.w + 6 && a.y < b.y + b.h + 6 && b.y < a.y + a.h + 6;
  const tam = { x: TAM.cx - TAM.w / 2, y: TAM.cy - TAM.h / 2, w: TAM.w, h: TAM.h };
  for (const d of DU_AN) {
    const v = xepVong(d.manh);
    v.forEach((a, i) => {
      assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= KHUNG.rong && a.y + a.h <= KHUNG.cao, `${d.id}/${a.id}: lòi khỏi khung`);
      assert.ok(!ove(a, tam), `${d.id}/${a.id}: đè tâm`);
      for (const b of v.slice(i + 1)) assert.ok(!ove(a, b), `${d.id}: ${a.id} đè ${b.id}`);
      assert.ok(Math.hypot(a.tuX - TAM.cx, (a.tuY - TAM.cy) * 1.3) < TAM.w, `${d.id}/${a.id}: nan không xuất phát từ tâm`);
    });
  }
});

test('công tắc kiểu xem và đường chia sẻ được nối vào trang', () => {
  const view = doc('src/components/lo-trinh/TongView.tsx'), trang = doc('src/app/lo-trinh/page.tsx');
  assert.match(view, /type Kieu = 'cua-ban' \| 'ban-do' \| 'du-an'/);
  assert.match(view, /aria-pressed=\{kieu === k\}/, 'ba nút đổi cách xem dựng từ TEN_KIEU, nút đang chọn phải báo aria-pressed');
  assert.match(view, /'\?kieu=ban-do'/, 'bản đồ toàn khoá không còn là mặc định nên phải có địa chỉ riêng');
  assert.match(view, /\?kieu=du-an&da=\$\{daId\}/, 'địa chỉ phải giữ kiểu và project để chia sẻ được');
  assert.match(view, /gopY &&/, 'thẻ góp ý chỉ dựng khi form có link hợp lệ');
  assert.match(trang, /gopY=\{feedbackFormHref\(\)\}/);
});

test('mọi `nut` mà thẻ khái niệm của Quán Mây và lab SQL trỏ tới đều là nút có thật của bản đồ', () => {
  const win = {};
  runInNewContext(readFileSync(new URL('../../public/quan-may/concepts.js', import.meta.url), 'utf8'), { window: win, console });
  const kn = Object.values(win.PEKhaiNiem.DATA.khaiNiem);
  const nuts = kn.map((k) => k.nut).filter(Boolean);
  assert.ok(kn.length >= 15 && nuts.length >= 10, `chỉ đọc được ${kn.length} khái niệm, ${nuts.length} nút: bộ đọc hỏng?`);
  for (const id of new Set(nuts)) assert.ok(NUT_THEO_ID[id], `concepts.js trỏ /lo-trinh#${id} mà bản đồ không có nút đó`);
  assert.ok(new Set(nuts).size >= 6, 'thẻ khái niệm phải phủ nhiều nút khác nhau');
});

// ───────────────────────── tương phản nhãn ─────────────────────────

test('nhãn trên bản đồ đạt tương phản 4,5:1 (tính từ chính hai tệp CSS)', () => {
  const css = doc('src/components/lo-trinh/lo-trinh.module.css');
  const mau = Object.fromEntries([...doc('public/static/css/lo-trinh-tokens.css').matchAll(/(--lt-[a-z-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]));
  const lay = (lop, thuocTinh) => {
    const hit = new RegExp(`\\n\\.${lop} \\{[^}]*?\\n  ${thuocTinh}: var\\((--lt-[a-z-]+)\\);`).exec(css);
    assert.ok(hit && mau[hit[1]], `.${lop}: không đọc được ${thuocTinh}`);
    return mau[hit[1]];
  };
  const sang = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const cap = ['nhanVao', 'nhanTiep', 'nhanDuAn', 'nhanSap'].map((lop) => ['nhanNut', lop]);
  cap.push(['nhanTam', 'tamDuAn']); // "Project N" trong ô giữa của kiểu "project ở giữa"
  for (const [lopChu, lopNen] of cap) {
    const [chu, nen] = [sang(lay(lopChu, 'color')), sang(lay(lopNen, 'background'))];
    const tiSo = (Math.max(chu, nen) + 0.05) / (Math.min(chu, nen) + 0.05);
    assert.ok(tiSo >= 4.5, `.${lopChu} trên .${lopNen}: ${tiSo.toFixed(2)}:1`);
  }
});
