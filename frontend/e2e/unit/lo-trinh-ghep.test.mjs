// BỘ LUẬT GHÉP LỘ TRÌNH (#114): khảo sát + tiến độ → danh sách bài cần học.
//
// VÌ SAO CÓ CỔNG NÀY. Đây là trái tim của phần đề xuất trong epic #105: nó nói với người học "bạn cần học 63 bài".
// Con số sai hay một bài đứng trước bài nó cần là lời hứa sai với người học, mà không ai thấy cho tới khi họ kẹt.
// Bảng số bài ở #114 (96 / 80 / 67 / 63 / 80 / 37, khuôn nhiều mảng 66) được kiểm ở đây đúng từng con số.
//
// Đồ thị học trước `can-hoc-truoc.json` sinh từ nội dung bài (scripts/lo-trinh/can-hoc-truoc.mjs); nguồn ở `scripts/`
// không lên Vercel, thiếu thì ca đối chiếu bị bỏ qua (CI chạy trên cả cây repo).
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

import {
  BAI_MOC, KHUON, MANG, MUC_TIEU, VIEC_DA_LAM, bao, chonKhuon, docDoThi, ghepLoTrinh,
} from '../../src/lib/lo-trinh/ghep.ts';
import { NUT_THEO_ID } from '../../src/lib/lo-trinh/tong.ts';

const goc = (p) => new URL(`../../../${p}`, import.meta.url);
const CO_NGUON = existsSync(goc('scripts/pe-da/source/course.json')) && existsSync(goc('scripts/pe-da/out/lessons.json'));
const DO_THI = docDoThi();

/** Mọi tập con của bốn việc đã làm được. */
const TAP_CON = Array.from({ length: 1 << VIEC_DA_LAM.length }, (_, m) => VIEC_DA_LAM.filter((_, i) => m & (1 << i)));
const HOAN_VI = (xs) => (xs.length <= 1 ? [xs] : xs.flatMap((x, i) => HOAN_VI([...xs.slice(0, i), ...xs.slice(i + 1)]).map((r) => [x, ...r])));
const dsBai = (lt) => lt.nhom.flatMap((n) => n.bai.map((b) => b.ma));

test('can-hoc-truoc.json khớp nội dung bài (sinh lại bằng scripts/lo-trinh/can-hoc-truoc.mjs)', { skip: !CO_NGUON }, async () => {
  const { dungDoThi, ghiChuoi } = await import('../../../scripts/lo-trinh/can-hoc-truoc.mjs');
  const { bai, boQua } = dungDoThi();
  const tep = readFileSync(new URL('../../src/lib/lo-trinh/can-hoc-truoc.json', import.meta.url), 'utf8');
  assert.equal(tep.replace(/\r\n/g, '\n'), ghiChuoi(bai), 'can-hoc-truoc.json cũ — chạy: node scripts/lo-trinh/can-hoc-truoc.mjs');
  assert.deepEqual(boQua, [], 'nguồn trỏ mã bài không có trong bốn khoá');
  assert.equal(DO_THI.size, 179 + 85 + 96 + 28, 'đồ thị phải phủ đủ bốn khoá');
});

test('khuôn "Làm việc với dữ liệu" ra đúng số bài của bảng #114 với từng việc đã làm được', () => {
  const bang = [
    [[], 96, 0],
    [['ham-vong-lap'], 80, 16],
    [['numpy'], 67, 29],
    [['pandas'], 63, 33],
    [['sql-group-by'], 80, 16],
    [['ham-vong-lap', 'numpy', 'pandas', 'sql-group-by'], 37, 59],
  ];
  for (const [daLam, soBai, boQua] of bang) {
    const lt = ghepLoTrinh({ mucTieu: 'du-lieu', daLam });
    assert.equal(lt.soBai, soBai, `du-lieu + [${daLam}]`);
    assert.equal(lt.boQua.daBiet, boQua, `du-lieu + [${daLam}]: số bài bỏ`);
    assert.equal(dsBai(lt).length, soBai, 'soBai phải bằng số bài trong các nhóm');
  }
});

test('chưa khảo sát thì dùng khuôn "Biết nhiều mảng" (66 bài); mục tiêu chưa có khuôn thì nói là đang dự phòng', () => {
  for (const vao of [undefined, {}, { mucTieu: null }]) {
    const lt = ghepLoTrinh(vao);
    assert.equal(lt.khuon, 'nhieu-mang');
    assert.equal(lt.soBai, 66);
    assert.equal(lt.duPhong, false, 'chưa khảo sát không phải là "dự phòng"');
  }
  for (const m of MUC_TIEU) {
    const { khuon, duPhong } = chonKhuon(m);
    assert.equal(duPhong, !KHUON[m], `${m}: cờ dự phòng`);
    assert.equal(khuon.id, KHUON[m] ? m : 'nhieu-mang');
  }
});

test('KHÔNG lộ trình nào có bài đứng trước bài nó cần, và mọi bài cần thì hoặc có mặt hoặc có lý do bỏ', () => {
  let soLoTrinh = 0;
  const daHocMau = [[], ['PY01', 'PY02', 'NP01', 'S04']];
  const vungMau = [[], ['py-numpy']];
  for (const mucTieu of [null, ...MUC_TIEU]) {
    for (const daLam of TAP_CON) {
      for (const mang of HOAN_VI([...MANG])) {
        for (const daHoc of daHocMau) {
          for (const phanVung of vungMau) {
            const lt = ghepLoTrinh({ mucTieu, daLam, mang, daHoc, phanVung });
            soLoTrinh++;
            const thu = new Map(dsBai(lt).map((m, i) => [m, i]));
            assert.equal(thu.size, lt.soBai, 'một bài xuất hiện hai lần');
            const boDuoc = new Set([...daHoc, ...bao(daLam.map((v) => BAI_MOC[v]))]);
            for (const id of phanVung) for (const b of DO_THI.values()) if (b.khoa === NUT_THEO_ID[id].khoa && NUT_THEO_ID[id].phan.includes(b.phan)) boDuoc.add(b.ma);
            for (const [ma, i] of thu) {
              for (const c of DO_THI.get(ma).can) {
                if (thu.has(c)) assert.ok(thu.get(c) < i, `${JSON.stringify({ mucTieu, daLam, mang })}: ${ma} đứng trước ${c}`);
                else assert.ok(boDuoc.has(c), `${ma} cần ${c} mà ${c} vừa không có mặt vừa không có lý do bỏ`);
              }
            }
          }
        }
      }
    }
  }
  assert.equal(soLoTrinh, (MUC_TIEU.length + 1) * 16 * 6 * 4, 'vòng lặp không đi hết các tổ hợp');
});

test('mảng người học thích nhất đứng ngay sau nền chung; mảng không nêu vẫn có, đứng sau', () => {
  const thuChang = (lt) => [...new Set(lt.nhom.map((n) => n.chang))];
  assert.deepEqual(thuChang(ghepLoTrinh({ mang: ['ai'] })), ['nen', 'ai', 'du-lieu', 'database']);
  assert.deepEqual(thuChang(ghepLoTrinh({ mang: ['database', 'du-lieu'] })), ['nen', 'database', 'du-lieu', 'ai']);
  assert.deepEqual(thuChang(ghepLoTrinh({})), ['nen', 'du-lieu', 'database', 'ai']);
  // Đổi thứ tự mảng không làm đổi tập bài, chỉ đổi thứ tự.
  const a = dsBai(ghepLoTrinh({ mang: ['ai'] })).sort(), b = dsBai(ghepLoTrinh({})).sort();
  assert.deepEqual(a, b);
});

test('bài đã học và phần đã vững bị bỏ, mỗi bài chỉ đếm vào một lý do', () => {
  const goc = ghepLoTrinh({ mucTieu: 'du-lieu' });
  const lt = ghepLoTrinh({ mucTieu: 'du-lieu', daHoc: ['PY01', 'PY02', 'S08'], phanVung: ['py-numpy'], daLam: ['ham-vong-lap'] });
  assert.ok(!dsBai(lt).some((m) => ['PY01', 'PY02', 'S08'].includes(m) || m.startsWith('NP')), 'còn bài đã học hoặc bài NumPy đã vững');
  assert.equal(lt.boQua.daHoc, 3);
  const soNumPy = dsBai(goc).filter((m) => DO_THI.get(m).khoa === 'python_advanced' && DO_THI.get(m).phan === 2).length;
  assert.equal(lt.boQua.daVung, soNumPy);
  assert.equal(lt.boQua.daBiet, 16 - 2, 'PY01, PY02 đã tính là "đã học", không đếm lại là "đã biết"');
  assert.equal(lt.soBai + lt.boQua.daHoc + lt.boQua.daVung + lt.boQua.daBiet, goc.soBai);
  // Mã lạ (bài đã gỡ, nút không có) không làm hỏng hàm.
  assert.equal(ghepLoTrinh({ mucTieu: 'du-lieu', daHoc: ['XX99'], phanVung: ['khong-co'] }).soBai, 96);
});

test('ước tính số tuần chỉ khi biết thời lượng: bài Database ghi 0 phút nên chỉ có số bài', () => {
  const coDb = ghepLoTrinh({ mucTieu: 'du-lieu', phutMoiTuan: 180 });
  assert.equal(coDb.soPhut, null);
  assert.equal(coDb.soTuan, null);
  // Khai biết SQL GROUP BY thì khuôn nhiều mảng không còn bài Database nào: Python và ML đều có thời lượng.
  const khongDb = ghepLoTrinh({ daLam: ['sql-group-by'], phutMoiTuan: 180 });
  assert.ok(khongDb.nhom.every((n) => n.khoa !== 'database'));
  const tong = khongDb.nhom.flatMap((n) => n.bai).reduce((s, b) => s + b.phut, 0);
  assert.equal(khongDb.soPhut, tong);
  assert.equal(khongDb.soTuan, Math.ceil(tong / 180));
  for (const pmt of [null, undefined, 0, -60]) assert.equal(ghepLoTrinh({ daLam: ['sql-group-by'], phutMoiTuan: pmt }).soTuan, null);
});

test('khuôn là dữ liệu: mọi bài đích và bài mốc có trong đồ thị, mọi khuôn ghép được', () => {
  for (const ma of Object.values(BAI_MOC)) assert.ok(DO_THI.has(ma), `bài mốc ${ma}`);
  for (const k of Object.values(KHUON)) {
    for (const c of k.chang) for (const ma of c.dich) assert.ok(DO_THI.has(ma), `${k.id}/${c.id}: bài đích ${ma}`);
    assert.ok(ghepLoTrinh({ mucTieu: k.id }).soBai > 0);
  }
  assert.throws(() => bao(['XX99']), /không có trong bốn khoá/);
});

test('bộ luật không gọi mạng, không đọc nhật ký học, không đọc bộ nhớ trình duyệt', () => {
  const src = readFileSync(new URL('../../src/lib/lo-trinh/ghep.ts', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  for (const cam of [/\bfetch\s*\(/, /learning[-_]?events?/i, /localStorage/, /XMLHttpRequest/, /apiFetch/]) assert.doesNotMatch(src, cam);
});
