// Câu giải thích cho mỗi kiểu lỗi mà phân tích cây cú pháp sinh ra (phan-tich.py: dot_bien), kèm bài nên xem lại.
// `cu` là chữ đúng trong lời giải, `moi` là chữ trong bản sai. Viết cho người mới: nói mã đang làm gì, rồi nói cần gì.
const sau = (a, b) => (a > b ? b : a); // bài xem lại không được đứng sau bài của đề

export const GIANG = {
  'moc-thieu': { on: 'PY09', giang: ({ cu, moi }) => `\`${moi}\` bỏ sót đúng giá trị nằm ở mốc. Đề tính cả mốc nên phải là \`${cu}\`.` },
  'moc-thua': { on: 'PY09', giang: ({ cu, moi }) => `\`${moi}\` tính cả giá trị nằm đúng ở mốc. Đề không tính mốc đó nên phải là \`${cu}\`.` },
  'va-hoac': { on: 'PY09', giang: ({ cu }) => (cu === 'and' ? '`or` chỉ cần một vế đúng. Đề đòi cả hai vế cùng đúng nên phải là `and`.' : '`and` đòi cả hai vế cùng đúng. Đề chỉ cần một vế nên phải là `or`.') },
  'quen-not': { on: 'PY09', giang: () => 'Thiếu `not` nên điều kiện bị ngược.' },
  'phep-chia': { on: 'PY05', giang: ({ cu }) => ({ '//': '`/` giữ cả phần lẻ. Đề chỉ lấy phần trọn nên phải là `//`.', '%': '`//` cho biết chia được mấy lần. Đề hỏi phần còn lại nên phải là `%`.', '/': '`//` bỏ mất phần lẻ. Kết quả có thể lẻ nên phải là `/`.' })[cu] },
  'bo-ngoac': { on: 'PY05', giang: () => 'Thiếu cặp ngoặc tròn. Python nhân chia trước, cộng trừ sau, nên phép trong ngoặc không còn được tính trước.' },
  'gan-de': { on: 'PY05', giang: ({ cu }) => `\`=\` thay hẳn giá trị cũ, nên chỉ còn lại lần cuối. Muốn dồn vào giá trị cũ thì dùng \`${cu}\`.` },
  'khoi-dau': { on: 'PY14', giang: () => 'Biến này bắt đầu từ 1 nên kết quả bị dôi ra 1. Chưa đếm gì thì phải bắt đầu từ 0.' },
  'elif-thanh-if': { on: 'PY09', giang: () => 'Khối `if` thứ hai được xét lại từ đầu và ghi đè kết quả của khối trên. `elif` chỉ được xét khi khối trên không đúng.' },
  'quen-canh': { on: 'PY09', giang: () => 'Thiếu phần xử lý trường hợp đặc biệt mà đề nói riêng.' },
  'break-continue': { on: 'PY15', giang: () => '`continue` chỉ bỏ qua một lượt rồi chạy tiếp. Muốn dừng hẳn vòng lặp thì phải là `break`.' },
  'continue-break': { on: 'PY15', giang: () => '`break` dừng hẳn vòng lặp, nên các phần tử đứng sau không được xét. Muốn bỏ qua một lượt thì dùng `continue`.' },
  'range-hut': { on: 'PY14', giang: () => 'Vòng lặp dừng sớm một lượt, nên phần tử cuối không được xét.' },
  'range-dau': { on: 'PY14', giang: () => 'Vòng lặp bắt đầu muộn một lượt, nên thiếu lượt đầu tiên.' },
  'float-int': { on: 'PY04', giang: () => '`int()` không đọc được chữ có phần lẻ như "12.5". Giá trị có thể lẻ nên phải dùng `float()`.' },
  'bo-int': { on: 'PY04', giang: () => 'Thiếu `int()`, nên giá trị vẫn là chữ chứ chưa phải số.' },
  'bo-strip': { on: 'PY08', giang: () => 'Thiếu `.strip()`, nên dấu cách ở hai đầu vẫn còn.' },
  'bo-lower': { on: 'PY08', giang: () => 'Thiếu `.lower()`, nên chữ hoa vẫn còn.' },
  'bo-title': { on: 'PY08', giang: () => 'Thiếu `.title()`, nên chữ đầu mỗi từ chưa viết hoa.' },
  'bo-sorted': { on: 'PY13', giang: () => 'Thiếu `sorted()`, nên kết quả vẫn là tập hợp, chưa phải danh sách có thứ tự.' },
  'bo-set': { on: 'PY13', giang: () => 'Thiếu `set()`, nên giá trị trùng bị đếm nhiều lần.' },
  'get-thanh-ngoac': { on: 'PY12', giang: () => 'Ngoặc vuông báo lỗi khi không có khóa. `.get()` cho sẵn một giá trị dự phòng.' },
  'bo-copy': { on: 'PY10', giang: () => 'Thiếu `.copy()`, nên hai tên cùng trỏ vào một danh sách.' },
  'cat-lech': { on: 'PY07', giang: () => 'Đoạn cắt bị lệch một ký tự.' },
  'chi-so-lech': { on: 'PY07', giang: ({ cu }) => (cu === '-1' ? '`[0]` là phần tử đầu. Phần tử cuối là `[-1]`.' : 'Vị trí bị lệch một đơn vị. Python đếm từ 0.') },
};

/** {giang, on} cho một bản đột biến của đề thuộc bài `bai`. */
export function giangCho(m, bai) {
  const g = GIANG[m.ma];
  if (!g) throw new Error(`phép đổi "${m.ma}" chưa có câu giải thích`);
  return { giang: g.giang(m), on: sau(g.on, bai) };
}
