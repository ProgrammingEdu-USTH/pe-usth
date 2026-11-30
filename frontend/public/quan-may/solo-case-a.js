/* Case A, optional extra: find suspicious drawer openings in two tables, written alone. */
(() => {
'use strict';
const QM = window.QuanMay;
const { h, O, T, enter } = QM.lib;

const quote = (v) => (typeof v === 'number' ? String(v) : `'${v}'`);
const insert = (name, rows) => `INSERT INTO ${name} VALUES ${rows.map((r) => `(${r.map(quote).join(', ')})`).join(', ')};`;
const setup = (sales, opens) => 'CREATE TABLE ban_hang (id INTEGER, phut TEXT, nhan_vien TEXT);\nCREATE TABLE mo_ket (id INTEGER, phut TEXT, nhan_vien TEXT);\n'
  + insert('ban_hang', sales) + '\n' + insert('mo_ket', opens);

/* An opening is explained only by a sale of the same person in the same minute. */
const suspects = (sales, opens) => {
  const counts = new Map();
  opens.filter(([, minute, who]) => !sales.some(([, m, w]) => m === minute && w === who)).forEach(([, , who]) => counts.set(who, (counts.get(who) || 0) + 1));
  return [...counts].filter(([, n]) => n >= 2);
};
const night = (id, sales, opens, label) => ({ id, setup: setup(sales, opens), want: { columns: ['nhan_vien', 'so_lan'], values: suspects(sales, opens) }, label, sales, opens });

const SHOWN = night('shown',
  [[1, '20:01', 'NV03'], [2, '20:04', 'NV05'], [3, '20:09', 'NV03'], [4, '20:15', 'NV05'], [5, '20:22', 'NV01']],
  [[1, '20:01', 'NV03'], [2, '20:04', 'NV05'], [3, '20:07', 'NV03'], [4, '20:09', 'NV03'], [5, '20:12', 'NV03'], [6, '20:15', 'NV01'], [7, '20:18', 'NV05'], [8, '20:22', 'NV01'], [9, '20:30', 'NV03']],
  O('Tối bạn được xem', 'The evening you can see'));
/* here the same minute is shared by two people, and one person opens twice in one sold minute */
const HIDDEN = night('hidden',
  [[1, '21:00', 'NV02'], [2, '21:00', 'NV04'], [3, '21:05', 'NV02'], [4, '21:11', 'NV04']],
  [[1, '21:00', 'NV02'], [2, '21:00', 'NV04'], [3, '21:05', 'NV04'], [4, '21:05', 'NV02'], [5, '21:08', 'NV04'], [6, '21:11', 'NV02'], [7, '21:11', 'NV04'], [8, '21:11', 'NV04'], [9, '21:20', 'NV01']],
  O('Một tối khác (ẩn)', 'Another evening (hidden)'));

const small = (title, rows) => h('table', { class: 'tries2' }, h('caption', {}, title), h('thead', {}, h('tr', {}, ['id', 'phut', 'nhan_vien'].map((c) => h('th', {}, c)))),
  h('tbody', {}, rows.map((r) => h('tr', {}, r.map((v) => h('td', {}, String(v)))))));
const data = () => h('details', { class: 'solo-data', open: true }, h('summary', {}, T(O('Hai bảng của tối bạn được xem', 'The two tables of the evening you can see'))),
  h('div', { class: 'solo-pair' }, h('div', { class: 'table' }, small('ban_hang', SHOWN.sales)), h('div', { class: 'table' }, small('mo_ket', SHOWN.opens))));

function board(host, spec, c) {
  const values = c ? c.got.values : [];
  host.replaceChildren(h('p', { class: 'solo-goal' }, h('b', {}, T(O('Cần hỏi chuyện', 'Worth a conversation'))), h('span', {}, T(spec.label))),
    h('ol', { class: 'tries' }, values.map((v, i) => enter(h('li', {}, h('span', { class: 'mono' }, String(v[0])), h('b', {}, T(O(`${v[1]} lần mở két không bán gì`, `${v[1]} openings with no sale`)))), i * 160, 'translateX(-16px)'))));
  return { event() { return 0; }, end() {} };
}

QM.solo['case-a'] = {
  tasks: [{
    id: 'alone', lang: 'sql', scene: board, table: data,
    tab: O('Tự viết, không hình', 'On your own, no picture'),
    title: O('Ai mở két mà không bán gì?', 'Who opened the drawer without a sale?'),
    goal: O('Tự viết truy vấn đúng trên **dữ liệu ẩn**', 'Write a query that is right on **hidden data**'),
    brief: O('`mo_ket` ghi mỗi lần két mở, `ban_hang` ghi mỗi đơn. Một lần mở két **đáng ngờ** khi **cùng người đó** không có đơn nào **trong cùng phút**. Trả về `nhan_vien` và **số lần** đáng ngờ, chỉ những người có **từ 2 lần** trở lên.', '`mo_ket` logs each drawer opening, `ban_hang` each order. An opening is **suspicious** when **that same person** has no order **in that minute**. Return `nhan_vien` and the **number** of suspicious openings, only for people with **2 or more**.'),
    starter: O('-- tự viết một câu SELECT\n', '-- write one SELECT yourself\n'),
    cases: [SHOWN, HIDDEN],
    ask: O('Vụ đã khép. Đây là câu hỏi **chưa chặng nào dạy**: tìm thứ **không có** dòng đối chiếu.', 'The case is closed. This question was **in no stage**: find what has **no** matching row.'),
    win: O('Bạn vừa tìm ra thứ **không tồn tại** trong bảng kia. Kiểm toán thật làm đúng như vậy.', 'You found what is **missing** from the other table. Real audits do exactly this.'),
    hints: [
      O('Bạn cần những dòng của `mo_ket` mà **không tìm được** dòng khớp trong `ban_hang`.', 'You need rows of `mo_ket` that **find no** match in `ban_hang`.'),
      O('Hai cách: `LEFT JOIN … WHERE ban_hang.id IS NULL`, hoặc `WHERE NOT EXISTS (…)`. Phải khớp **cả phút lẫn người**.', 'Either `LEFT JOIN … WHERE ban_hang.id IS NULL` or `WHERE NOT EXISTS (…)`. Match **both minute and person**.'),
      O('Sau đó `GROUP BY nhan_vien` và `HAVING COUNT(*) >= 2`.', 'Then `GROUP BY nhan_vien` and `HAVING COUNT(*) >= 2`.'),
    ],
  }],
};
})();
