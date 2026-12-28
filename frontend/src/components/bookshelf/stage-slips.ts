export type SlipRow = { id: string; cells: string[] };
export type SlipResult = { from: string[]; cells: string[]; bar?: number };

export type SlipStep = { mark: string; say: string };

export type StageSlip = {
  lesson: string;
  story: string;
  lookUp?: true;
  question: string;
  name: string;
  columns: string[];
  rows: SlipRow[];
  code: string;
  steps: readonly [SlipStep, SlipStep];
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
    story: 'Tối nay Nhanh, máy tính tiền của quán, bị hỏng. Bàn 4 gọi tính tiền, Linh phải tự cộng.',
    question: 'Bàn 4 gọi ba món, hết bao nhiêu tiền?',
    name: 'ban_4',
    columns: ['Món', 'Nghìn đồng'],
    rows: rows(['Trà đào', '35'], ['Bạc xỉu', '32'], ['Bánh chuối', '25']),
    code: 'sum(ban_4.values())',
    steps: [
      { mark: 'ban_4.values()', say: 'Lấy giá của từng món ra khỏi hoá đơn.' },
      { mark: 'sum', say: 'Cộng tất cả lại thành một số.' },
    ],
    resultColumns: ['Cả bàn', 'Nghìn đồng'],
    results: [{ from: ['r1', 'r2', 'r3'], cells: ['Tổng', '92'] }],
    answer: '92 nghìn đồng.',
  },
  {
    lesson: 'NP14',
    story: 'Cô Tư, chủ quán, muốn thuê thêm người cho những giờ bán trên 40 cốc.',
    question: 'Giờ nào quán bán trên 40 cốc?',
    name: 'gio, coc',
    columns: ['Giờ', 'Cốc'],
    rows: rows(['7', '52'], ['9', '38'], ['12', '61'], ['15', '24'], ['19', '47']),
    code: 'gio[coc > 40]',
    steps: [
      { mark: 'coc > 40', say: 'So từng giờ với 40 cốc.' },
      { mark: 'gio[', say: 'Chỉ giữ lại những giờ đạt.' },
    ],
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
    story: 'Hết ca, năm tờ đơn nằm lẫn lộn. Mai Linh cần nhập thêm hàng cho món bán chạy.',
    question: 'Món nào bán được nhiều cốc nhất?',
    name: 'don',
    columns: ['mon', 'coc'],
    rows: rows(['Trà đào', '2'], ['Cà phê sữa', '1'], ['Trà đào', '3'], ['Bạc xỉu', '2'], ['Cà phê sữa', '3']),
    code: 'don.groupby("mon")["coc"].sum()',
    steps: [
      { mark: 'groupby("mon")', say: 'Tìm các dòng có cùng tên món.' },
      { mark: '["coc"].sum()', say: 'Gộp mỗi món làm một, cộng số cốc.' },
    ],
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
    story: 'Cô Tư cho Linh nghỉ mỗi tuần một ngày. Linh muốn chọn ngày quán vắng nhất.',
    lookUp: true,
    question: 'Ngày nào quán bán ít nhất?',
    name: 'thu, coc',
    columns: ['Thứ', 'Cốc'],
    rows: rows(['Hai', '38'], ['Ba', '41'], ['Tư', '22'], ['Năm', '44'], ['Sáu', '63']),
    code: 'ax.barh(thu, coc)',
    steps: [
      { mark: 'thu, coc', say: 'Mỗi ngày đi cùng số cốc của nó.' },
      { mark: 'barh', say: 'Vẽ mỗi ngày thành một thanh ngang.' },
    ],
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
    story: 'Giờ đông khách, tin nhắn tới dồn dập. Linh cần trả lời tin về đơn hàng trước.',
    question: 'Khách nhắn, tin nào có mã đơn?',
    name: 'tin',
    columns: ['Tin nhắn'],
    rows: rows(['Đơn HD07 giao trễ'], ['Quán mở mấy giờ?'], ['Huỷ giúp mình HD12'], ['Cho mình thêm đá']),
    code: '[t for t in tin if re.search(r"HD\\d+", t)]',
    steps: [
      { mark: 're.search(r"HD\\d+", t)', say: 'Tìm trong từng tin chữ HD có số theo sau.' },
      { mark: '[t for t in tin', say: 'Chỉ giữ lại những tin tìm thấy.' },
    ],
    resultColumns: ['Tin nhắn'],
    results: [
      { from: ['r1'], cells: ['Đơn HD07 giao trễ'] },
      { from: ['r3'], cells: ['Huỷ giúp mình HD12'] },
    ],
    answer: 'Hai tin, về đơn HD07 và HD12.',
  },
  {
    lesson: 'CT04',
    story: 'Ba bàn cùng chờ mà quán chỉ có một máy pha. Linh thử đổi thứ tự.',
    lookUp: true,
    question: 'Pha đơn nào trước để khách ít phải chờ?',
    name: 'don',
    columns: ['Bàn', 'Phút pha'],
    rows: rows(['Bàn 1', '8'], ['Bàn 2', '2'], ['Bàn 3', '4']),
    code: 'sorted(don, key=lambda d: d[1])',
    steps: [
      { mark: 'key=lambda d: d[1]', say: 'Nhìn vào số phút pha của từng đơn.' },
      { mark: 'sorted', say: 'Xếp từ nhanh tới lâu.' },
    ],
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
    story: 'Gần nửa đêm, còn ba cuốn sổ chưa cộng. Linh gọi cô Tư và Nhanh cùng làm.',
    question: 'Ba cuốn sổ, cộng cùng lúc được không?',
    name: 'ba_so',
    columns: ['Ca', 'Số cốc trong sổ'],
    rows: rows(['Sáng', '12, 9, 15'], ['Chiều', '8, 11'], ['Tối', '20, 6, 7']),
    code: 'list(pool.map(sum, ba_so))',
    steps: [
      { mark: 'pool.map', say: 'Chia mỗi người một cuốn sổ.' },
      { mark: 'sum', say: 'Ba người cộng cùng lúc.' },
    ],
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
    story: 'Đơn viết tay không ai đọc nổi. Linh làm cho Nhanh một cửa sổ để gõ đơn.',
    question: 'Gom ba ô nhập thành một dòng đơn thế nào?',
    name: 'mon, so, ban',
    columns: ['Ô nhập', 'Người bán gõ'],
    rows: rows(['mon', 'trà đào'], ['so', '2'], ['ban', '4']),
    code: 'f"{so.get()} {mon.get()}, bàn {ban.get()}"',
    steps: [
      { mark: 'so.get()} {mon.get()}, bàn {ban.get()', say: 'Đọc chữ đang nằm trong từng ô.' },
      { mark: 'f"', say: 'Ghép các ô thành một câu.' },
    ],
    resultColumns: ['Quầy pha thấy'],
    results: [{ from: ['r1', 'r2', 'r3'], cells: ['2 trà đào, bàn 4'] }],
    answer: 'Đọc từng ô bằng get() rồi ghép lại.',
  },
  {
    lesson: 'EX02',
    story: 'Cà phê sắp hết. Muốn đặt vừa đủ, Linh cần biết mỗi ly tốn bao nhiêu gam.',
    question: 'Mỗi ly dùng trung bình bao nhiêu gam cà phê?',
    name: 'bang',
    columns: ['mon', 'luong'],
    rows: rows(['Latte', '8.5'], ['Mocha', '7.0'], ['Espresso', '10.0'], ['Bạc xỉu', '6.5']),
    code: 'bang["luong"].mean()',
    steps: [
      { mark: 'bang["luong"]', say: 'Chỉ lấy cột luong.' },
      { mark: 'mean()', say: 'Cộng lại rồi chia cho bốn món.' },
    ],
    resultColumns: ['Trung bình', 'gam'],
    results: [{ from: ['r1', 'r2', 'r3', 'r4'], cells: ['Bốn món', '8.0'] }],
    answer: '8 gam. Bảng có cả chữ lẫn số, chỉ lấy cột luong.',
  },
  {
    lesson: 'RD03',
    story: 'Cô Tư xếp lại thực đơn theo số cốc, và lo tên món bị lệch khỏi con số.',
    lookUp: true,
    question: 'Xếp theo số cốc, tên món có đi theo không?',
    name: 'ten, coc',
    columns: ['Món', 'Cốc'],
    rows: rows(['Trà đào', '30'], ['Latte', '12'], ['Bạc xỉu', '45'], ['Mocha', '21']),
    code: 'ten[np.argsort(coc)]',
    steps: [
      { mark: 'np.argsort(coc)', say: 'Tìm thứ tự của số cốc, từ ít tới nhiều.' },
      { mark: 'ten[', say: 'Lấy tên món theo đúng thứ tự ấy.' },
    ],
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
    story: 'Một năm sau, quán thứ hai mở cửa. Linh và cô Tư chọn món đứng đầu thực đơn.',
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
    steps: [
      { mark: '"coc"', say: 'Nhìn vào cột số cốc, không phải cột tiền.' },
      { mark: 'ascending=False', say: 'Xếp từ nhiều xuống ít.' },
    ],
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

const SPREAD = 19;

export function layRows(slip: StageSlip) {
  const room = slip.rows.length * ROW;
  const tall = Math.min(TALLEST, Math.floor(room / slip.results.length));
  const top = Math.round((room - tall * slip.results.length) / 2);
  const results = slip.results.map((_, i) => top + i * tall);
  const slot = results.length === 1 ? room : tall;
  const goes = slip.rows.map((row) => {
    const to = slip.results.findIndex((r) => r.from.includes(row.id));
    if (to < 0) return null;
    const { from } = slip.results[to];
    const fan = Math.min(SPREAD, (slot - ROW) / Math.max(1, from.length - 1));
    return { to, y: results[to] + (tall - ROW) / 2 + (from.indexOf(row.id) - (from.length - 1) / 2) * fan };
  });
  return { room, tall, results, goes };
}

export function codeParts(slip: StageSlip) {
  const marks = slip.steps
    .map(({ mark }, i) => ({ step: i + 1, at: slip.code.indexOf(mark), end: slip.code.indexOf(mark) + mark.length }))
    .sort((a, b) => a.at - b.at);
  const parts: { text: string; step?: number }[] = [];
  let from = 0;
  for (const { step, at, end } of marks) {
    if (at > from) parts.push({ text: slip.code.slice(from, at) });
    parts.push({ text: slip.code.slice(at, end), step });
    from = end;
  }
  if (from < slip.code.length) parts.push({ text: slip.code.slice(from) });
  return parts;
}

export const scenePath = (slip: StageSlip, state: 'truoc' | 'sau', width: 720 | 1180) =>
  `/tu-sach/chuyen-${PYTHON_SLIPS.indexOf(slip) + 1}-${state}-${width}.webp`;
