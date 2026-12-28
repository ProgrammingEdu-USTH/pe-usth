export type SlipRow = { id: string; cells: string[] };
export type SlipResult = { from: string[]; cells: string[]; bar?: number };

export type StageSlip = {
  lesson: string;
  question: string;
  name: string;
  columns: string[];
  rows: SlipRow[];
  code: string;
  resultColumns: string[];
  results: SlipResult[];
  asides?: number[];
  hit?: number;
  answer: string;
};

const rows = (...list: string[][]): SlipRow[] => list.map((cells, i) => ({ id: `r${i + 1}`, cells }));

export const PYTHON_SLIPS: readonly StageSlip[] = [
  {
    lesson: 'PY12',
    question: 'Bàn 4 gọi ba món, hết bao nhiêu tiền?',
    name: 'ban_4',
    columns: ['Món', 'Nghìn đồng'],
    rows: rows(['Trà đào', '35'], ['Bạc xỉu', '32'], ['Bánh chuối', '25']),
    code: 'sum(ban_4.values())',
    resultColumns: ['Cả bàn', 'Nghìn đồng'],
    results: [{ from: ['r1', 'r2', 'r3'], cells: ['Tổng', '92'] }],
    answer: '92 nghìn đồng.',
  },
  {
    lesson: 'NP14',
    question: 'Giờ nào quán bán trên 40 cốc?',
    name: 'gio, coc',
    columns: ['Giờ', 'Cốc'],
    rows: rows(['7', '52'], ['9', '38'], ['12', '61'], ['15', '24'], ['19', '47']),
    code: 'gio[coc > 40]',
    resultColumns: ['Giờ', 'Cốc'],
    results: [
      { from: ['r1'], cells: ['7', '52'] },
      { from: ['r3'], cells: ['12', '61'] },
      { from: ['r5'], cells: ['19', '47'] },
    ],
    asides: [1],
    answer: '7 giờ, 12 giờ và 19 giờ.',
  },
  {
    lesson: 'PD14',
    question: 'Món nào bán được nhiều cốc nhất?',
    name: 'don',
    columns: ['mon', 'coc'],
    rows: rows(['Trà đào', '2'], ['Cà phê sữa', '1'], ['Trà đào', '3'], ['Bạc xỉu', '2'], ['Cà phê sữa', '3']),
    code: 'don.groupby("mon")["coc"].sum()',
    resultColumns: ['mon', 'coc'],
    results: [
      { from: ['r4'], cells: ['Bạc xỉu', '2'] },
      { from: ['r2', 'r5'], cells: ['Cà phê sữa', '4'] },
      { from: ['r1', 'r3'], cells: ['Trà đào', '5'] },
    ],
    hit: 2,
    answer: 'Trà đào, 5 cốc.',
  },
  {
    lesson: 'VZ04',
    question: 'Ngày nào quán bán ít nhất?',
    name: 'thu, coc',
    columns: ['Thứ', 'Cốc'],
    rows: rows(['Hai', '38'], ['Ba', '41'], ['Tư', '22'], ['Năm', '44'], ['Sáu', '63']),
    code: 'ax.barh(thu, coc)',
    resultColumns: ['Thứ', 'Cốc'],
    results: [
      { from: ['r5'], cells: ['Sáu', '63'], bar: 1 },
      { from: ['r4'], cells: ['Năm', '44'], bar: 44 / 63 },
      { from: ['r3'], cells: ['Tư', '22'], bar: 22 / 63 },
      { from: ['r2'], cells: ['Ba', '41'], bar: 41 / 63 },
      { from: ['r1'], cells: ['Hai', '38'], bar: 38 / 63 },
    ],
    hit: 2,
    answer: 'Thứ Tư, 22 cốc. barh vẽ từ dưới lên.',
  },
  {
    lesson: 'SY03',
    question: 'Khách nhắn, tin nào có mã đơn?',
    name: 'tin',
    columns: ['Tin nhắn'],
    rows: rows(['Đơn HD07 giao trễ'], ['Quán mở mấy giờ?'], ['Huỷ giúp mình HD12'], ['Cho mình thêm đá']),
    code: '[t for t in tin if re.search(r"HD\\d+", t)]',
    resultColumns: ['Tin nhắn'],
    results: [
      { from: ['r1'], cells: ['Đơn HD07 giao trễ'] },
      { from: ['r3'], cells: ['Huỷ giúp mình HD12'] },
    ],
    answer: 'Hai tin, về đơn HD07 và HD12.',
  },
  {
    lesson: 'CT04',
    question: 'Pha đơn nào trước để khách ít phải chờ?',
    name: 'don',
    columns: ['Bàn', 'Phút pha'],
    rows: rows(['Bàn 1', '8'], ['Bàn 2', '2'], ['Bàn 3', '4']),
    code: 'sorted(don, key=lambda d: d[1])',
    resultColumns: ['Bàn', 'Phút pha'],
    results: [
      { from: ['r2'], cells: ['Bàn 2', '2'] },
      { from: ['r3'], cells: ['Bàn 3', '4'] },
      { from: ['r1'], cells: ['Bàn 1', '8'] },
    ],
    answer: 'Đơn nhanh trước. Chờ trung bình từ 6 phút xuống dưới 3.',
  },
  {
    lesson: 'CT14',
    question: 'Ba cuốn sổ, cộng cùng lúc được không?',
    name: 'ba_so',
    columns: ['Ca', 'Số cốc trong sổ'],
    rows: rows(['Sáng', '12, 9, 15'], ['Chiều', '8, 11'], ['Tối', '20, 6, 7']),
    code: 'list(pool.map(sum, ba_so))',
    resultColumns: ['Ca', 'Tổng'],
    results: [
      { from: ['r1'], cells: ['Sáng', '36'] },
      { from: ['r2'], cells: ['Chiều', '19'] },
      { from: ['r3'], cells: ['Tối', '33'] },
    ],
    asides: [0],
    answer: 'Được. Mỗi tiến trình nhận một sổ.',
  },
  {
    lesson: 'GU05',
    question: 'Gom ba ô nhập thành một dòng đơn thế nào?',
    name: 'mon, so, ban',
    columns: ['Ô nhập', 'Người bán gõ'],
    rows: rows(['mon', 'trà đào'], ['so', '2'], ['ban', '4']),
    code: 'f"{so.get()} {mon.get()}, bàn {ban.get()}"',
    resultColumns: ['Quầy pha thấy'],
    results: [{ from: ['r1', 'r2', 'r3'], cells: ['2 trà đào, bàn 4'] }],
    answer: 'Đọc từng ô bằng get() rồi ghép lại.',
  },
  {
    lesson: 'EX02',
    question: 'Mỗi ly dùng trung bình bao nhiêu gam cà phê?',
    name: 'bang',
    columns: ['mon', 'luong'],
    rows: rows(['Latte', '8.5'], ['Mocha', '7.0'], ['Espresso', '10.0'], ['Bạc xỉu', '6.5']),
    code: 'bang["luong"].mean()',
    resultColumns: ['Trung bình', 'gam'],
    results: [{ from: ['r1', 'r2', 'r3', 'r4'], cells: ['Bốn món', '8.0'] }],
    answer: '8 gam. Bảng có cả chữ lẫn số, chỉ lấy cột luong.',
  },
  {
    lesson: 'RD03',
    question: 'Xếp theo số cốc, tên món có đi theo không?',
    name: 'ten, coc',
    columns: ['Món', 'Cốc'],
    rows: rows(['Trà đào', '30'], ['Latte', '12'], ['Bạc xỉu', '45'], ['Mocha', '21']),
    code: 'ten[np.argsort(coc)]',
    resultColumns: ['Món', 'Cốc'],
    results: [
      { from: ['r2'], cells: ['Latte', '12'] },
      { from: ['r4'], cells: ['Mocha', '21'] },
      { from: ['r1'], cells: ['Trà đào', '30'] },
      { from: ['r3'], cells: ['Bạc xỉu', '45'] },
    ],
    asides: [1],
    answer: 'Có, vì ta xếp tên theo thứ tự của coc.',
  },
  {
    lesson: 'TH02',
    question: 'Món thu nhiều nhất có bán nhiều cốc nhất?',
    name: 'theo_mon',
    columns: ['Món', 'Thu được', 'coc'],
    rows: rows(
      ['Latte', '22.002', '618'],
      ['Americano with Milk', '19.005', '621'],
      ['Cappuccino', '13.278', '368'],
      ['Americano', '8.546', '327'],
    ),
    code: 'theo_mon.sort_values("coc", ascending=False)',
    resultColumns: ['Món', 'Thu được', 'coc'],
    results: [
      { from: ['r2'], cells: ['Americano with Milk', '19.005', '621'] },
      { from: ['r1'], cells: ['Latte', '22.002', '618'] },
      { from: ['r3'], cells: ['Cappuccino', '13.278', '368'] },
      { from: ['r4'], cells: ['Americano', '8.546', '327'] },
    ],
    answer: 'Không. Latte thu nhiều nhất nhưng thua 3 cốc.',
  },
];

export function slipFor(stage: { lessons: readonly { code: string }[] }): StageSlip | null {
  return PYTHON_SLIPS.find((slip) => stage.lessons.some((l) => l.code === slip.lesson)) ?? null;
}

export const isNumeric = (cells: string[]) => cells.every((c) => /^\d[\d.,]*$/.test(c));

export const ROW = 28;
const TALLEST = 52;

export function layRows(slip: StageSlip) {
  const room = slip.rows.length * ROW;
  const tall = Math.min(TALLEST, Math.floor(room / slip.results.length));
  const top = Math.round((room - tall * slip.results.length) / 2);
  const results = slip.results.map((_, i) => top + i * tall);
  const goes = slip.rows.map((row) => {
    const to = slip.results.findIndex((r) => r.from.includes(row.id));
    return to < 0 ? null : results[to] + (tall - ROW) / 2;
  });
  return { room, tall, results, goes };
}
