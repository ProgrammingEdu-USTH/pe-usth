/**
 * VŨ TRỤ KHOÁ HỌC (`/dai-thien-van/vu-tru`) — các lời hứa đo được không cần trình duyệt: mọi bài thật đều có một đường,
 * đường sai không được đoán hộ, bốn hệ ngang hàng, và sao không chồng nhau ở màn hẹp nhất còn bản đồ.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  CHO_TRONG,
  GOC_VU_TRU,
  SO_CHO_HE,
  TAM_HE,
  VUNG_SAO,
  choCuaChom,
  choCuaHe,
  chuTienDo,
  doanCuaDuong,
  docViTri,
  duongCua,
  duongSao,
  khoaLop,
  saoTrongChum,
  tamBay,
  tangTren,
  thoiGianBay,
} from '../../src/lib/dai-thien-van/vu-tru.ts';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const doc = (p) => readFileSync(`${GOC}${p}`, 'utf8').replace(/\r\n/g, '\n');
const json = (p) => JSON.parse(doc(p));

/** Hình dạng thật của bốn khoá (số chặng, số bài, mã bài) đọc từ đúng hai tệp mà Tủ sách đọc. */
function heThat() {
  const py = json('src/lib/curricula.json').CURRICULA.python_advanced.modules.map((m) => m.lessons.map((t) => t.split(/\s*[·:—-]\s+/)[0].trim()));
  const tinh = json('src/lib/doc-courses.json');
  const khoa = [
    ['python', py],
    ...[['sql', 'database'], ['database-advanced', 'database_advanced'], ['machine-learning', 'machine_learning']].map(([slug, id]) => [
      slug,
      tinh[id].modules.map((m) => m.lessons.map((l) => l.code)),
    ]),
  ];
  let no = 0;
  return khoa.map(([slug, chom]) => {
    no = 0;
    return {
      slug,
      courseId: slug,
      ten: slug,
      gioiThieu: '',
      chom: chom.map((ds, i) => ({ ten: `c${i}`, sao: ds.map((ma) => ({ no: (no += 1), ma, ten: ma, href: '/', moTa: '' })) })),
    };
  });
}
const HE = heThat();
const cach = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test('mọi chặng và mọi bài của bốn khoá có đúng một đường, đọc ngược lại ra đúng chỗ', () => {
  let bai = 0;
  const thay = new Set();
  HE.forEach((h, he) => {
    h.chom.forEach((c, i) => {
      const chom = i + 1;
      for (const v of [{ tang: 2, he, chom }, ...c.sao.map((_, sao) => ({ tang: 3, he, chom, sao }))]) {
        const d = duongCua(v, HE);
        assert.deepEqual(docViTri(doanCuaDuong(d), HE), v, d);
        assert.ok(!thay.has(d), `hai chỗ chung một đường: ${d}`);
        thay.add(d);
      }
      bai += c.sao.length;
    });
  });
  // Tổng đọc lại thẳng từ hai tệp giáo trình, không ghi cứng: PR thêm bài không đụng gì tới đài. Sàn để ca không rỗng.
  const dem = (khoa) => khoa.modules.reduce((s, m) => s + m.lessons.length, 0);
  const tinh = json('src/lib/doc-courses.json');
  const tong = [json('src/lib/curricula.json').CURRICULA.python_advanced, tinh.database, tinh.database_advanced, tinh.machine_learning].reduce((s, k) => s + dem(k), 0);
  assert.ok(bai >= 100, `chỉ đọc được ${bai} bài`);
  assert.equal(bai, tong);
  assert.deepEqual(docViTri([], HE), { tang: 0 });
  const cuoi = HE[0].chom[2].sao.length - 1;
  assert.equal(duongCua({ tang: 3, he: 0, chom: 3, sao: cuoi }, HE), `${GOC_VU_TRU}/python/3/${HE[0].chom[2].sao[cuoi].ma}`);
});

test('đường không trỏ vào thứ có thật thì trả null (trang trả 404), không đoán hộ', () => {
  for (const d of [['khong-co'], ['python', '0'], ['python', '99'], ['python', '3x'], ['python', '03'], ['python', '3', 'XX99'], ['python', '3', 'PD14', 'them']]) {
    assert.equal(docViTri(d, HE), null, d.join('/'));
  }
});

test('Back và Esc lùi đúng một tầng; chòm và sao chung một lớp trời; cú bay 800 ms rồi 600 ms', () => {
  const sao = { tang: 3, he: 1, chom: 2, sao: 1 };
  assert.deepEqual(tangTren(sao), { tang: 2, he: 1, chom: 2 });
  assert.deepEqual(tangTren(tangTren(sao)), { tang: 1, he: 1 });
  assert.deepEqual(tangTren({ tang: 1, he: 1 }), { tang: 0 });
  assert.equal(tangTren({ tang: 0 }), null);
  assert.equal(khoaLop(sao), khoaLop(tangTren(sao)));
  assert.notEqual(khoaLop(sao), khoaLop({ tang: 1, he: 1 }));
  assert.deepEqual(tamBay({ tang: 0 }, { tang: 1, he: 2 }, HE), choCuaHe(2));
  assert.deepEqual(tamBay(sao, { tang: 1, he: 1 }, HE), choCuaChom(1, HE[1].chom.length));
  assert.deepEqual([thoiGianBay(false), thoiGianBay(true)], [800, 600]);
});

test('bốn hệ ngang hàng: đủ chỗ cho đúng các khoá đang có, không hệ nào ở tâm', () => {
  // `shelfLine` là dòng dưới mỗi cuốn trên kệ, mỗi khoá đúng một (kệ bìa quay mặt 1dc33e0a đã bỏ nhãn gáy sách).
  const soSach = [...doc('src/components/bookshelf/bookshelf-catalog.ts').matchAll(/shelfLine: '/g)].length;
  assert.equal(soSach, 4);
  assert.equal(SO_CHO_HE, soSach, 'thêm khoá thì thêm chỗ trong vu-tru.ts');
  const cho = [...Array.from({ length: soSach }, (_, i) => choCuaHe(i)), CHO_TRONG];
  const tam = { x: cho.reduce((s, p) => s + p.x, 0) / cho.length, y: cho.reduce((s, p) => s + p.y, 0) / cho.length };
  assert.ok(cho.every((p) => cach(p, tam) > 150), 'một hệ đứng giữa sẽ đọc thành khoá gốc');
  for (let i = 0; i < cho.length; i += 1) for (let j = i + 1; j < cho.length; j += 1) assert.ok(cach(cho[i], cho[j]) > 270, `hệ ${i} và ${j} sát nhau`);
});

test('sao không chồng nhau: ngay ở bản đồ hẹp nhất (1100 px) hai đích bấm vẫn rời nhau', () => {
  const toiThieu = 48 / (1100 / 1440); // đích 48 px màn hình đổi ra đơn vị sân khấu
  const soBai = [...new Set(HE.flatMap((h) => h.chom.map((c) => c.sao.length)))];
  for (const n of soBai) {
    const ds = duongSao(n);
    assert.equal(ds.length, n);
    for (const p of ds) assert.ok(p.x >= VUNG_SAO.trai && p.x <= VUNG_SAO.phai && p.y >= VUNG_SAO.tren && p.y <= VUNG_SAO.duoi, `${n} bài: sao ra ngoài vùng`);
    for (let i = 0; i < n; i += 1) for (let j = i + 1; j < n; j += 1) assert.ok(cach(ds[i], ds[j]) >= toiThieu, `${n} bài: sao ${i} và ${j} cách ${cach(ds[i], ds[j]).toFixed(0)}`);
    assert.deepEqual(duongSao(n), ds, 'tất định: sao ở đúng chỗ cũ giữa hai lần ghé');
    // chấm trong chòm nhìn từ xa (bán kính 3,2) không đè nhau
    const chum = Array.from({ length: n }, (_, i) => saoTrongChum(i));
    for (let i = 0; i < n; i += 1) for (let j = i + 1; j < n; j += 1) assert.ok(cach(chum[i], chum[j]) > 6.4);
  }
  for (const n of new Set(HE.map((h) => h.chom.length))) {
    const ds = Array.from({ length: n }, (_, i) => choCuaChom(i, n));
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) assert.ok(Math.abs(ds[i].x - ds[j].x) >= 156 || Math.abs(ds[i].y - ds[j].y) >= 60, `${n} chòm: ${i} và ${j} chồng`);
      assert.ok(cach(ds[i], TAM_HE) > 240);
    }
  }
});

test('chữ tiến độ không bịa số: chưa biết hoặc chưa xong bài nào thì chỉ nói số bài', () => {
  const sao = HE[0].chom[0].sao;
  assert.equal(chuTienDo(sao, null), `${sao.length} bài`);
  assert.equal(chuTienDo(sao, new Set()), `${sao.length} bài`);
  assert.equal(chuTienDo(sao, new Set([1, 2, 99999])), `xong 2/${sao.length} bài`);
});
