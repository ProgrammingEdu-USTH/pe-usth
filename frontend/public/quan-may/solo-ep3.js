/* Episode 3, written in SQL: the rows the learner's query returns light up in the till's
   own table; then a question about a table nobody has shown, with no picture. */
(() => {
'use strict';
const QM = window.QuanMay;
const { h, O, T, enter, later, calm, money } = QM.lib;

const quote = (v) => (v === null ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const table = (name, columns, types, rows) => `CREATE TABLE ${name} (${columns.map((c, i) => `${c} ${types[i]}`).join(', ')});\n`
  + `INSERT INTO ${name} VALUES\n${rows.map((r) => `(${r.map(quote).join(', ')})`).join(',\n')};`;

/* ---------- task 1: which orders drained the drawer ---------- */
const ORDER_COLS = ['id', 'gio', 'mon', 'gia', 'ma_giam', 'da_tra'];
const orderTable = (rows) => table('don_hang', ORDER_COLS, ['INTEGER', 'TEXT', 'TEXT', 'INTEGER', 'TEXT', 'INTEGER'], rows.map((r) => ORDER_COLS.map((c) => r[c])));
const row = (id, gio, mon, gia, ma_giam, da_tra) => ({ id, gio, mon, gia, ma_giam, da_tra });
const OTHER_DAY = [
  row(201, '08:00', 'td', 20000, null, 20000), row(202, '09:30', 'cm', 25000, 'SINHNHAT', 0), row(203, '10:00', 'ts', 30000, 'TEST100', 30000),
  row(204, '13:00', 'st', 35000, 'TEST100', 0), row(205, '13:20', 'td', 20000, 'HSSV', 18000), row(206, '16:45', 'ts', 30000, 'TEST100', 0), row(207, '19:00', 'td', 20000, null, 0),
];
const day = (id, rows, label) => {
  const guilty = rows.filter((r) => r.ma_giam === 'TEST100' && r.da_tra === 0).map((r) => [r.id]);
  return { id, rows, guilty: guilty.map((g) => g[0]), setup: orderTable(rows), want: { columns: ['id'], values: guilty }, label };
};

/* The till's table; the learner's rows light up one by one. */
function ledger(host, spec, c) {
  const lines = spec.rows.map((r) => h('div', { class: 'tr', role: 'row', 'data-id': r.id }, ORDER_COLS.map((k) => h('span', { role: 'cell', class: 'c-' + k + (r[k] === null ? ' null' : '') + (k === 'da_tra' && r[k] === 0 ? ' zero' : '') },
    r[k] === null ? 'NULL' : k === 'gia' || k === 'da_tra' ? r[k].toLocaleString('vi-VN') : String(r[k])))));
  const note = h('p', { class: 'big-n', 'aria-live': 'polite' });
  host.replaceChildren(h('p', { class: 'solo-goal' }, h('b', {}, T(spec.label)), h('span', {}, T(O('bảng don_hang', 'table don_hang')))),
    h('div', { class: 'table solo-table', role: 'table' }, h('div', { class: 'tr th', role: 'row' }, ORDER_COLS.map((k) => h('span', { role: 'columnheader', class: 'c-' + k }, k))), h('div', { class: 'tbody', role: 'rowgroup' }, lines)), note);
  return {
    event() { return 0; },
    end() {
      if (!c || c.error) return;
      /* the first column says which orders were returned */
      const picked = new Set(c.got.values.map((v) => Number(v[0])));
      const hits = spec.rows.filter((r) => picked.has(r.id));
      hits.forEach((r, i) => later(calm ? 0 : i * 160, () => {
        const line = lines[spec.rows.indexOf(r)];
        line.classList.add(spec.guilty.includes(r.id) ? 'picked' : 'wrongpick');
        enter(line, 0, 'translateX(-10px)');
      }));
      spec.rows.forEach((r, i) => { if (spec.guilty.includes(r.id) && !picked.has(r.id)) lines[i].classList.add('missed'); });
      const sum = hits.reduce((a, r) => a + r.gia, 0);
      later(calm ? 0 : hits.length * 160 + 100, () => {
        note.className = 'big-n ' + (c.ok ? 'good' : 'bad');
        note.textContent = T(O(`${c.got.values.length} dòng · giá niêm yết ${money(sum)}`, `${c.got.values.length} rows · listed price ${money(sum)}`));
      });
    },
  };
}

const WATCH = {
  id: 'watch', lang: 'sql', scene: ledger,
  tab: O('Truy vấn thành hình', 'A query you can watch'),
  title: O('Câu SQL của bạn soi sổ', 'Your SQL searches the ledger'),
  goal: O('Câu truy vấn lôi ra **đúng** những đơn làm hụt két, ngày nào cũng đúng', 'Your query returns **exactly** the orders that drained the till, on any day'),
  brief: O('Trả về **cột `id`** của những đơn dùng mã `TEST100` mà quán **thu 0₫**. Bấm **Chạy** rồi xem đơn nào sáng lên: xanh là đúng thủ phạm, đỏ là bắt nhầm, viền đứt là bỏ sót. Câu của bạn còn được chạy trên sổ của một ngày khác.', 'Return **column `id`** of the orders that used code `TEST100` and **collected 0₫**. Press **Run** and watch which rows light up: green is right, red is wrongly accused, dashed is missed. Your query also runs on another day’s ledger.'),
  starter: O('-- đơn nào làm hụt két?\nSELECT id\nFROM don_hang\nWHERE da_tra = 0;', '-- which orders drained the till?\nSELECT id\nFROM don_hang\nWHERE da_tra = 0;'),
  cases: [day('today', QM.eps.ep3.rules.ROWS, O('Sổ hôm nay', 'Today’s ledger')), day('other', OTHER_DAY, O('Sổ một ngày khác', 'Another day’s ledger'))],
  ask: O('Lần này không bấm chọn nữa: bạn **tự gõ** câu hỏi cho cơ sở dữ liệu.', 'No dropdowns this time: **type** the question for the database yourself.'),
  win: O('Đúng cả hai ngày, không oan ai. Giờ thử một bảng **chưa ai đưa bạn xem**.', 'Right on both days and nobody wrongly accused. Now try a table **nobody has shown you**.'),
  lose(c) {
    if (c.error && c.error.kind === 'empty') return O('Chưa có câu `SELECT` nào để chạy. Viết câu truy vấn rồi bấm lại.', 'There is no `SELECT` to run yet. Write the query and press again.');
    if (c.error) return O('SQLite chưa chạy được câu này. Đọc lời báo lỗi ở ca bị đỏ.', 'SQLite cannot run this yet. Read the error on the red case.');
    if (c.diff.loai === 'so-cot') return O('Đề chỉ cần **một cột** `id`.', 'The task asks for **one column**, `id`.');
    return O('Nhìn hàng đỏ và hàng viền đứt: điều kiện nào còn thiếu, hay đang thừa?', 'Look at the red and dashed rows: which condition is missing, or too much?');
  },
  hints: [
    O('Có đơn thu 0₫ là quà thật của quán. Chỉ đơn mang **một mã** nhất định mới làm hụt két.', 'Some 0₫ orders are real gifts. Only orders with **one code** drain the till.'),
    O('Ghép hai điều kiện bằng `AND`.', 'Join two conditions with `AND`.'),
    O('`WHERE ma_giam = \'TEST100\' AND da_tra = 0`', '`WHERE ma_giam = \'TEST100\' AND da_tra = 0`'),
  ],
};

/* ---------- task 2: a different table, a different question ---------- */
const STOCK_COLS = ['id', 'ngay', 'mat_hang', 'so_luong', 'don_gia', 'nguoi_nhap'];
const FROM = '2026-11-01';
const SHOWN = [
  [1, '2026-10-28', 'Sữa tươi', 20, 32000, 'Linh'], [2, '2026-11-01', 'Trà đen', 5, 120000, 'Minh'], [3, '2026-11-03', 'Sữa tươi', 10, 32000, 'Linh'],
  [4, '2026-11-05', 'Đào ngâm', 12, 55000, 'Minh'], [5, '2026-11-09', 'Sữa tươi', 15, 34000, 'An'], [6, '2026-11-12', 'Trân châu', 8, 40000, 'An'],
  [7, '2026-11-15', 'Trà đen', 2, 125000, 'Linh'], [8, '2026-10-30', 'Đào ngâm', 30, 50000, 'Linh'], [9, '2026-11-20', 'Ly giấy', 500, 600, 'Minh'],
];
const HIDDEN = [
  [1, '2026-11-01', 'Cà phê hạt', 3, 210000, 'An'], [2, '2026-11-01', 'Đường', 10, 22000, 'An'], [3, '2026-11-02', 'Cà phê hạt', 2, 230000, null],
  [4, '2026-10-31', 'Đường', 100, 20000, 'Linh'], [5, '2026-11-18', 'Ống hút', 100, 9000, 'Minh'], [6, '2026-11-21', 'Đường', 25, 21000, null], [7, '2026-10-05', 'Bột cacao', 9, 150000, 'An'],
];
const totals = (rows) => {
  const sums = new Map();
  rows.filter((r) => r[1] >= FROM).forEach(([, , item, count, price]) => {
    const t = sums.get(item) || [item, 0, 0];
    t[1] += count; t[2] += count * price; sums.set(item, t);
  });
  return [...sums.values()].sort((a, b) => b[2] - a[2]);
};
const stock = (id, rows, label) => ({ id, setup: table('nhap_kho', STOCK_COLS, ['INTEGER', 'TEXT', 'TEXT', 'INTEGER', 'INTEGER', 'TEXT'], rows), want: { columns: ['mat_hang', 'tong_so_luong', 'tong_tien'], values: totals(rows) }, label });

const sample = () => h('details', { class: 'solo-data', open: true }, h('summary', {}, T(O(`Bảng nhap_kho (${SHOWN.length} dòng bạn được xem)`, `Table nhap_kho (${SHOWN.length} rows you may see)`))),
  h('div', { class: 'table' }, h('table', { class: 'tries2' }, h('thead', {}, h('tr', {}, STOCK_COLS.map((c) => h('th', {}, c)))),
    h('tbody', {}, SHOWN.map((r) => h('tr', {}, r.map((v) => h('td', {}, String(v)))))))));

/* The reward: the answer drawn as the shelf it describes. */
function shelf(host, spec, c) {
  const values = c ? c.got.values : [];
  const top = Math.max(1, ...values.map((v) => Number(v[2]) || 0));
  host.replaceChildren(h('p', { class: 'solo-goal' }, h('b', {}, T(O('Tiền nằm ở kệ nào', 'Where the money sits'))), h('span', {}, T(spec.label))),
    h('ol', { class: 'solo-bars' }, values.map((v, i) => enter(h('li', {}, h('span', {}, String(v[0])), h('i', { style: `width:${(Number(v[2]) / top) * 100}%` }), h('b', {}, money(Number(v[2])))), i * 140, 'translateX(-16px)'))));
  return { event() { return 0; }, end() {} };
}

const ALONE = {
  id: 'alone', lang: 'sql', scene: shelf, table: sample, ordered: true,
  tab: O('Tự viết, không hình', 'On your own, no picture'),
  title: O('Tiền nhập kho tháng này', 'This month’s stock spend'),
  goal: O('Tự viết, đề lạ: đúng trên **dữ liệu ẩn**', 'On your own, new problem: right on **hidden data**'),
  brief: O('Mỗi dòng của `nhap_kho` là một lần nhập hàng. Với các lần nhập **từ ngày `2026-11-01`**, trả về mỗi mặt hàng một dòng gồm **ba cột**: tên mặt hàng, tổng số lượng, tổng tiền (`so_luong` × `don_gia`); xếp tổng tiền **giảm dần**.', 'Each row of `nhap_kho` is one delivery. For deliveries **from `2026-11-01` on**, return one row per item with **three columns**: item name, total quantity, total money (`so_luong` × `don_gia`), **largest money first**.'),
  starter: O('-- tự viết một câu SELECT\n', '-- write one SELECT yourself\n'),
  cases: [stock('shown', SHOWN, O('Dữ liệu bạn đang thấy', 'The data you can see')), stock('hidden', HIDDEN, O('Một tháng khác (ẩn)', 'Another month (hidden)'))],
  ask: O('Bảng mới, câu hỏi mới, **không có hình**. Đọc kỹ đề rồi tự viết.', 'A new table, a new question, **no picture**. Read carefully and write it.'),
  win: O('Đúng cả trên dữ liệu bạn không được xem. Lọc, gom, tính, xếp: đủ một câu báo cáo thật.', 'Right even on data you never saw. Filter, group, compute, sort: a real report query.'),
  hints: [
    O('Làm theo thứ tự: lọc ngày bằng `WHERE`, rồi mới gom theo `mat_hang`.', 'In order: filter dates with `WHERE`, then group by `mat_hang`.'),
    O('Tiền của một lần nhập là `so_luong * don_gia`; cộng từng lần lại: `SUM(so_luong * don_gia)`.', 'One delivery costs `so_luong * don_gia`; add them: `SUM(so_luong * don_gia)`.'),
    O('Điều kiện là `ngay >= \'2026-11-01\'`, cuối cùng `ORDER BY` tổng tiền `DESC`.', 'The condition is `ngay >= \'2026-11-01\'`, then `ORDER BY` the total `DESC`.'),
  ],
};

QM.solo.ep3 = { tasks: [WATCH, ALONE] };
})();
