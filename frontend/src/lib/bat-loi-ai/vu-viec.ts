/**
 * BẮT LỖI AI — mười đoạn mã ngắn "trợ lý AI trả lời" cho một quán cà phê. Người học phải nói đoạn nào dùng được, đoạn nào
 * sai, và CHỨNG MINH bằng một đầu vào làm nó sai.
 *
 * VÌ SAO ĐÒI ĐẦU VÀO: chỉ bấm "Có lỗi" thì đoán bừa cũng đúng một nửa, và người bấm "Có lỗi" cho mọi câu trông như giỏi lên.
 * Một đầu vào cụ thể thì chạy thử được: mã của AI và mã tham chiếu cho hai kết quả khác nhau, hoặc không.
 *
 * VÌ SAO NỬA SỐ CÂU ĐO LÀ MÃ ĐÚNG: cùng lý do trên. Bài toàn mã sai chỉ dạy người ta nghi mọi thứ.
 *
 * HAI ĐỀ SONG SONG (A, B): mỗi đề bốn câu cùng khuôn (một lỗi ranh giới, một lỗi giá trị khởi đầu, hai đoạn đúng). Nửa số
 * người làm A trước rồi B, nửa kia ngược lại, để một đề lỡ dễ hơn không trông như người học tiến bộ.
 *
 * GIỚI HẠN: đề và đáp án nằm trong trang, chấm ngay trên máy người học. Đây là bài luyện và công cụ cho buổi thử nhanh,
 * KHÔNG phải bài chẩn đoán đầu vào (kho đề đánh giá không nằm trong repo, quyết định #106 điểm 6).
 *
 * `maDung` (mã tham chiếu) và mọi giá trị trong tệp này được `e2e/unit/bat-loi-ai.test.mjs` chạy bằng Pyodide thật.
 */
export type KieuVao = 'so' | 'ds_so' | 'ds_chu';
export type GiaTriVao = number | number[] | string[];
export type Khuon = 'ranh-gioi' | 'khoi-dau' | 'vong-lap' | 'moc-dung';

export type VuViec = {
  id: string;
  /** Tên hàm; mã AI và mã tham chiếu cùng định nghĩa đúng tên này. */
  ham: string;
  ten: string;
  yeuCau: string;
  maAI: string;
  /** Hai ví dụ AI tự khoe; mã AI chạy đúng cả hai (nên đọc ví dụ thôi thì không thấy lỗi). */
  viDu: { vao: GiaTriVao; ra: string }[];
  maDung: string;
  coLoi: boolean;
  /** Lời giảng ở cuối: lỗi nằm đâu, hoặc vì sao đoạn này đúng. */
  giang: string;
  /** Một đầu vào làm mã AI sai. Chỉ có ở đoạn sai. */
  caHong?: GiaTriVao;
  thamSo: { ten: string; kieu: KieuVao; nhan: string; tu?: number; den?: number };
};

export type VuLuyen = VuViec & {
  goiY: [string, string];
  tests: { name: string; input: GiaTriVao; expected: string | number | boolean }[];
  baiHoc: string;
  /** Món bấm để ghép danh sách, đỡ phải gõ dấu trên điện thoại. */
  monChon?: string[];
};

const TIEN = { kieu: 'so', tu: 0, den: 100000 } as const;

const DE_A: Record<Khuon, VuViec> = {
  'ranh-gioi': {
    id: 'a-giam-gia', ham: 'tien_phai_tra', ten: 'Giảm giá đơn lớn',
    yeuCau: 'Đơn từ 100 nghìn đồng trở lên được giảm 10 nghìn. Hàm nhận tổng tiền của đơn (nghìn đồng) và trả về số tiền khách phải trả.',
    maAI: 'def tien_phai_tra(tong):\n    if tong > 100:\n        return tong - 10\n    return tong\n',
    viDu: [{ vao: 150, ra: '140' }, { vao: 60, ra: '60' }],
    maDung: 'def tien_phai_tra(tong):\n    if tong >= 100:\n        return tong - 10\n    return tong\n',
    coLoi: true, caHong: 100,
    giang: '"Từ 100 trở lên" có tính cả đúng 100, nhưng mã viết > 100. Khách mua vừa đúng 100 nghìn thì mất phần giảm giá. Cần >=.',
    thamSo: { ten: 'tong', nhan: 'Tổng tiền của đơn (nghìn đồng)', ...TIEN },
  },
  'khoi-dau': {
    id: 'a-tu-dong', ham: 'cao_nhat', ten: 'Nhiệt độ tủ đông',
    yeuCau: 'Tủ đông ghi nhiệt độ mỗi giờ. Hàm nhận danh sách nhiệt độ đã ghi (luôn có ít nhất một số) và trả về số cao nhất.',
    maAI: 'def cao_nhat(do):\n    lon = 0\n    for x in do:\n        if x > lon:\n            lon = x\n    return lon\n',
    viDu: [{ vao: [2, 5, 3], ra: '5' }, { vao: [-4, 1, -2], ra: '1' }],
    maDung: 'def cao_nhat(do):\n    lon = do[0]\n    for x in do:\n        if x > lon:\n            lon = x\n    return lon\n',
    coLoi: true, caHong: [-18, -15, -20],
    giang: 'Mã bắt đầu từ lon = 0. Khi cả ngày đều âm độ, không số nào lớn hơn 0 nên hàm trả về 0, một nhiệt độ chưa từng xảy ra. Nên bắt đầu từ do[0].',
    thamSo: { ten: 'do', kieu: 'ds_so', nhan: 'Các nhiệt độ đã ghi, cách nhau bằng dấu phẩy', tu: -100, den: 100 },
  },
  'vong-lap': {
    id: 'a-moi-truoc', ham: 'moi_nhat_truoc', ten: 'Đơn mới nhất lên đầu',
    yeuCau: 'Hàm nhận danh sách số đơn theo thứ tự khách đặt và trả về danh sách mới, đơn đặt sau cùng đứng đầu.',
    maAI: 'def moi_nhat_truoc(don):\n    ket_qua = []\n    for i in range(len(don) - 1, -1, -1):\n        ket_qua.append(don[i])\n    return ket_qua\n',
    viDu: [{ vao: [1, 2, 3], ra: '[3, 2, 1]' }, { vao: [7, 9], ra: '[9, 7]' }],
    maDung: 'def moi_nhat_truoc(don):\n    return don[::-1]\n',
    coLoi: false,
    giang: 'range(len(don) - 1, -1, -1) trông lạ mắt nhưng đúng: i đi từ vị trí cuối về 0. Mã lạ mắt chưa phải là mã sai, phải thử mới biết.',
    thamSo: { ten: 'don', kieu: 'ds_so', nhan: 'Các số đơn, cách nhau bằng dấu phẩy', tu: 0, den: 100000 },
  },
  'moc-dung': {
    id: 'a-gio-mo', ham: 'dang_mo', ten: 'Quán còn mở không',
    yeuCau: 'Quán mở cửa lúc 7 giờ và đóng lúc 22 giờ, tức đúng 22 giờ là đã đóng. Hàm nhận giờ hiện tại (0 đến 23) và trả về True nếu quán đang mở.',
    maAI: 'def dang_mo(gio):\n    return gio >= 7 and gio < 22\n',
    viDu: [{ vao: 10, ra: 'True' }, { vao: 23, ra: 'False' }],
    maDung: 'def dang_mo(gio):\n    return 7 <= gio <= 21\n',
    coLoi: false,
    giang: 'Đúng 7 giờ thì mở (>=), đúng 22 giờ thì đóng (<). Hai mốc đều khớp yêu cầu, nên đoạn này dùng được.',
    thamSo: { ten: 'gio', kieu: 'so', nhan: 'Giờ hiện tại (0 đến 23)', tu: 0, den: 23 },
  },
};

const DE_B: Record<Khuon, VuViec> = {
  'ranh-gioi': {
    id: 'b-phi-giao', ham: 'phi_giao', ten: 'Phí giao hàng',
    yeuCau: 'Giao dưới 3 km thì miễn phí. Từ 3 km trở lên thu 15 nghìn. Hàm nhận quãng đường (số km, là số nguyên) và trả về phí giao (nghìn đồng).',
    maAI: 'def phi_giao(km):\n    if km <= 3:\n        return 0\n    return 15\n',
    viDu: [{ vao: 1, ra: '0' }, { vao: 8, ra: '15' }],
    maDung: 'def phi_giao(km):\n    if km < 3:\n        return 0\n    return 15\n',
    coLoi: true, caHong: 3,
    giang: '"Từ 3 km trở lên" có tính cả đúng 3 km, nhưng mã viết km <= 3 là miễn phí. Chuyến đúng 3 km thì quán quên thu tiền. Cần km < 3.',
    thamSo: { ten: 'km', kieu: 'so', nhan: 'Quãng đường (km)', tu: 0, den: 1000 },
  },
  'khoi-dau': {
    id: 'b-re-nhat', ham: 're_nhat', ten: 'Món rẻ nhất',
    yeuCau: 'Hàm nhận danh sách giá các món (nghìn đồng, luôn có ít nhất một món) và trả về giá thấp nhất.',
    maAI: 'def re_nhat(gia):\n    nho = 100\n    for x in gia:\n        if x < nho:\n            nho = x\n    return nho\n',
    viDu: [{ vao: [35, 29, 42], ra: '29' }, { vao: [55, 120], ra: '55' }],
    maDung: 'def re_nhat(gia):\n    nho = gia[0]\n    for x in gia:\n        if x < nho:\n            nho = x\n    return nho\n',
    coLoi: true, caHong: [150, 120],
    giang: 'Mã bắt đầu từ nho = 100. Khi món nào cũng trên 100 nghìn, không giá nào nhỏ hơn 100 nên hàm trả về 100, một món không có trong thực đơn. Nên bắt đầu từ gia[0].',
    thamSo: { ten: 'gia', kieu: 'ds_so', nhan: 'Giá các món (nghìn đồng), cách nhau bằng dấu phẩy', tu: 0, den: 100000 },
  },
  'vong-lap': {
    id: 'b-tang-deu', ham: 'tang_deu', ten: 'Doanh thu tăng đều',
    yeuCau: 'Hàm nhận doanh thu từng ngày và trả về True nếu ngày nào cũng cao hơn ngày trước đó. Chỉ có một ngày thì coi là True.',
    maAI: 'def tang_deu(thu):\n    for i in range(1, len(thu)):\n        if thu[i] <= thu[i - 1]:\n            return False\n    return True\n',
    viDu: [{ vao: [10, 12, 15], ra: 'True' }, { vao: [10, 9, 15], ra: 'False' }],
    maDung: 'def tang_deu(thu):\n    return all(a < b for a, b in zip(thu, thu[1:]))\n',
    coLoi: false,
    giang: 'range(1, ...) bỏ qua ngày đầu là đúng, vì ngày đầu không có ngày trước để so. Hai ngày bằng nhau cũng bị <= bắt. Đoạn này dùng được.',
    thamSo: { ten: 'thu', kieu: 'ds_so', nhan: 'Doanh thu từng ngày, cách nhau bằng dấu phẩy', tu: 0, den: 100000 },
  },
  'moc-dung': {
    id: 'b-tang-ly', ham: 'so_ly_tang', ten: 'Thẻ tích điểm',
    yeuCau: 'Cứ đủ 10 con dấu thì khách được tặng 1 ly. Hàm nhận số con dấu và trả về số ly được tặng.',
    maAI: 'def so_ly_tang(dau):\n    return dau // 10\n',
    viDu: [{ vao: 25, ra: '2' }, { vao: 4, ra: '0' }],
    maDung: 'def so_ly_tang(dau):\n    ly = 0\n    while dau >= 10:\n        dau = dau - 10\n        ly = ly + 1\n    return ly\n',
    coLoi: false,
    giang: 'dau // 10 là chia lấy phần nguyên: 9 dấu được 0 ly, 10 dấu được 1 ly, 19 dấu vẫn 1 ly. Đúng ở mọi mốc.',
    thamSo: { ten: 'dau', kieu: 'so', nhan: 'Số con dấu', tu: 0, den: 100000 },
  },
};

export type TenDe = 'A' | 'B';
/** Thứ tự ô trong mã phiếu. Đổi thứ tự này là mọi phiếu cũ bị đọc sai: tăng `PHIEN_BAN` ở phieu.ts. */
export const KHUON: readonly Khuon[] = ['ranh-gioi', 'khoi-dau', 'vong-lap', 'moc-dung'];
const DE: Record<TenDe, Record<Khuon, VuViec>> = { A: DE_A, B: DE_B };
/** Thứ tự hỏi. Nếp đúng/sai của hai đề phải khác nhau, không thì lần đo hai đoán được theo lần một. */
const THU_TU_HOI: Record<TenDe, readonly Khuon[]> = {
  A: ['moc-dung', 'ranh-gioi', 'vong-lap', 'khoi-dau'],
  B: ['khoi-dau', 'vong-lap', 'moc-dung', 'ranh-gioi'],
};
export const cauCuaDe = (de: TenDe): VuViec[] => THU_TU_HOI[de].map((k) => DE[de][k]);
export const cauTheoKhuon = (de: TenDe): VuViec[] => KHUON.map((k) => DE[de][k]);

export const LUYEN: readonly VuLuyen[] = [
  {
    id: 'l-tra-sua', ham: 'co_tra_sua', ten: 'Đơn này có trà sữa không',
    yeuCau: 'Hàm nhận danh sách món của một đơn và trả về True nếu trong đơn có "trà sữa", không có thì trả về False.',
    maAI: 'def co_tra_sua(don):\n    for mon in don:\n        if mon == "trà sữa":\n            return True\n        else:\n            return False\n',
    viDu: [{ vao: ['trà sữa', 'bánh mì'], ra: 'True' }, { vao: ['cà phê'], ra: 'False' }],
    maDung: 'def co_tra_sua(don):\n    for mon in don:\n        if mon == "trà sữa":\n            return True\n    return False\n',
    coLoi: true, caHong: ['cà phê', 'trà sữa'],
    giang: 'Mã trả lời ngay sau món đầu tiên: món đầu không phải trà sữa là nó return False, chưa xem các món sau. Chỉ được kết luận "không có" khi đã xem hết đơn.',
    thamSo: { ten: 'don', kieu: 'ds_chu', nhan: 'Các món trong đơn, cách nhau bằng dấu phẩy' },
    monChon: ['cà phê', 'trà sữa', 'bánh mì'],
    goiY: [
      'Cả hai ví dụ của AI đều giống nhau ở một điểm: câu trả lời lộ ra ngay ở món đầu tiên.',
      'Thử một đơn có trà sữa nhưng trà sữa không đứng đầu.',
    ],
    tests: [
      { name: 'trà sữa đứng đầu', input: ['trà sữa', 'bánh mì'], expected: true },
      { name: 'trà sữa đứng cuối', input: ['cà phê', 'bánh mì', 'trà sữa'], expected: true },
      { name: 'không có trà sữa', input: ['cà phê', 'bánh mì'], expected: false },
      { name: 'đơn chỉ có một món', input: ['trà sữa'], expected: true },
    ],
    baiHoc: 'Ví dụ AI đưa ra đều chạy đúng, vì nó chọn ví dụ dễ. Hãy tự hỏi: ví dụ nào nó KHÔNG đưa?',
  },
  {
    id: 'l-xep-hang', ham: 'xep_hang', ten: 'Hạng thành viên',
    yeuCau: 'Từ 50 điểm là hạng "Bạc", từ 100 điểm là hạng "Vàng", dưới 50 điểm là "Đồng". Hàm nhận số điểm và trả về tên hạng.',
    maAI: 'def xep_hang(diem):\n    if diem >= 50:\n        return "Bạc"\n    elif diem >= 100:\n        return "Vàng"\n    else:\n        return "Đồng"\n',
    viDu: [{ vao: 60, ra: "'Bạc'" }, { vao: 10, ra: "'Đồng'" }],
    maDung: 'def xep_hang(diem):\n    if diem >= 100:\n        return "Vàng"\n    elif diem >= 50:\n        return "Bạc"\n    else:\n        return "Đồng"\n',
    coLoi: true, caHong: 120,
    giang: 'Khách 120 điểm cũng thoả diem >= 50 nên dừng ngay ở dòng đầu và thành "Bạc". Dòng "Vàng" không bao giờ chạy tới. Phải hỏi mốc cao trước.',
    thamSo: { ten: 'diem', kieu: 'so', nhan: 'Số điểm của khách', tu: 0, den: 100000 },
    goiY: [
      'Yêu cầu có ba hạng, còn ví dụ của AI chỉ cho thấy hai.',
      'Thử số điểm mà theo yêu cầu phải ra "Vàng".',
    ],
    tests: [
      { name: '10 điểm', input: 10, expected: 'Đồng' },
      { name: '50 điểm', input: 50, expected: 'Bạc' },
      { name: '99 điểm', input: 99, expected: 'Bạc' },
      { name: '100 điểm', input: 100, expected: 'Vàng' },
      { name: '250 điểm', input: 250, expected: 'Vàng' },
    ],
    baiHoc: 'Mỗi trường hợp trong yêu cầu phải có ít nhất một lần thử. Trường hợp AI không nhắc tới là chỗ đáng thử nhất.',
  },
];

/** Ba câu hỏi mang đi được, đưa ra sau hai vụ luyện và trước phần đo thứ hai. */
export const MEO: readonly { ten: string; noi: string }[] = [
  { ten: 'Thử đúng con số trong yêu cầu', noi: 'Yêu cầu nói 50, 100 thì thử đúng 50 và đúng 100. Mã hay sai ngay tại mốc.' },
  { ten: 'Thử danh sách khác thường', noi: 'Một phần tử, số âm, số thật lớn, hoặc thứ cần tìm nằm ở cuối.' },
  { ten: 'Thử cái AI không khoe', noi: 'Nhìn ví dụ của nó rồi hỏi: còn trường hợp nào chưa ai chạy?' },
];
