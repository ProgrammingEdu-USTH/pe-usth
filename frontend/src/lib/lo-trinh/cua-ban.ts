/**
 * "LỘ TRÌNH CỦA BẠN": học cách dựng một hệ thống, không phải học một ngôn ngữ.
 *
 * Người học chọn thứ muốn dựng và chỗ chạy; luật dưới đây ghép ra các bước. Họ đổi thứ tự, bỏ, thêm, tự khai phần đã
 * biết, và không bước nào bị khoá: sai thứ tự thì chỉ nhắc. Mọi luật là hàm thuần để kiểm bằng `node --test`.
 *
 * Mỗi bước tách "điều giữ lâu" (nguyên lý) khỏi "công cụ hôm nay", vì công cụ hạ tầng cũng đổi như ngôn ngữ.
 * Bài trỏ bằng MÃ BÀI như du-an.ts; mã không còn trong giáo trình thì dựng trang sẽ ném lỗi. Bài nào học trước bài nào thì
 * ke-hoach.ts tính từ nội dung bài, không khai tay ở đây.
 */
import { chuTuToken, type Chu } from '../ho-so/kho.ts';
import { phienTrongMay } from '../so-nguoi-hoc.ts';

export const MA_BUOC = [
  'vitri', 'usecase', 'ma', 'dulieu', 'hoi', 'api', 'sodo', 'quyen', 'dunglan',
  'donggoi', 'do', 'chimuc', 'cache', 'hangdoi', 'nhieumay', 'bansao', 'chonha',
] as const;
export type MaBuoc = (typeof MA_BUOC)[number];
/** Bên ngoài hệ thống (thanh toán, email, AI): có trên bản vẽ nhưng không phải thứ người học dựng. */
export type MaVat = MaBuoc | 'dichvu';

export type Buoc = {
  /** Nhãn ngắn trên bản vẽ. */
  nhan: string;
  ten: string;
  chuyen: string;
  nguyenLy: string;
  congCu: string;
  /** Thứ người học vẽ hoặc làm ra: tên ngắn trên bản đồ, và mô tả trong ngăn. */
  ve: string;
  veMoTa: string;
  /** Bài đích của bước. Các bài nền mà chúng cần thì ke-hoach.ts tự kéo vào theo can-hoc-truoc.json. */
  bai: readonly string[];
  /** Bài học sâu: không tính vào lộ trình, không tự gợi ý, vì cần thêm nhiều bài nền. */
  sau?: readonly string[];
  /** Giáo trình phủ bước này tới đâu: đủ, một phần, hay chưa có bài vừa sức. */
  phu: 'du' | 'mot-phan' | 'chua';
  choi?: ReadonlyArray<{ ten: string; href: string }>;
  doc?: ReadonlyArray<{ ten: string; href: string }>;
  can: readonly MaBuoc[];
};

const qm = (tap: number, ten: string) => ({ ten, href: `/quan-may#ep${tap}` });

export const BUOC: Record<MaBuoc, Buoc> = {
  vitri: {
    nhan: 'Người dùng', ten: 'Đọc một hệ thống có sẵn', can: [],
    chuyen: 'Khách bấm gọi món trên điện thoại. Từ lúc đó tới lúc quầy thấy đơn, chuyện gì xảy ra?',
    nguyenLy: 'Hệ thống nào cũng là các phần nói chuyện với nhau: ai hỏi, ai trả lời, ai giữ dữ liệu.',
    congCu: 'App, trang web, máy bán hàng',
    ve: 'Sơ đồ ngữ cảnh', veMoTa: 'Hệ thống ở giữa, người dùng và các bên ngoài ở quanh.',
    bai: ['C01'], phu: 'mot-phan', doc: [{ ten: 'Mô hình C4: vẽ hệ thống theo từng mức', href: 'https://c4model.com' }],
  },
  usecase: {
    nhan: 'Use case', ten: 'Hỏi ai dùng, để làm gì', can: ['vitri'],
    chuyen: 'Chủ quán bảo: “Làm cho anh cái app.” App đó ai dùng, và dùng để làm gì?',
    nguyenLy: 'Hỏi người dùng cần gì trước khi nghĩ tới máy móc.',
    congCu: 'Giấy bút, draw.io, PlantUML',
    ve: 'Sơ đồ use case', veMoTa: 'Từng người và những việc họ cần làm được.',
    bai: [], sau: ['D09'], phu: 'chua', choi: [qm(5, 'Việc gì làm trước')],
    doc: [{ ten: 'Vẽ sơ đồ use case (tiếng Anh)', href: 'https://support.microsoft.com/en-us/visio/create-a-uml-use-case-diagram' }],
  },
  ma: {
    nhan: 'Mã lệnh', ten: 'Viết một chương trình nhỏ', can: [],
    chuyen: 'Vẽ một ô ghi “máy chủ” thì dễ. Bên trong ô đó là gì?',
    nguyenLy: 'Chương trình nhận đầu vào, làm theo luật, rồi trả kết quả. Ngôn ngữ nào cũng vậy.',
    congCu: 'Python, Java, Go',
    ve: 'Một hàm nhỏ', veMoTa: 'Ví dụ hàm tính tiền cho một đơn hàng, chạy được và có thử.',
    bai: ['PY16'], phu: 'du',
  },
  dulieu: {
    nhan: 'Kho dữ liệu', ten: 'Sắp chỗ cho dữ liệu', can: ['usecase'],
    chuyen: 'Đơn hàng ghi trên giấy. Mất một tờ là mất một đơn.',
    nguyenLy: 'Mỗi sự thật chỉ ghi ở một chỗ. Các bảng nối với nhau bằng khoá.',
    congCu: 'MySQL, PostgreSQL, SQLite',
    ve: 'Sơ đồ ERD', veMoTa: 'Có những bảng nào và chúng nối với nhau ra sao.',
    bai: ['D05'], phu: 'du',
  },
  hoi: {
    nhan: 'Câu hỏi', ten: 'Hỏi dữ liệu cho đúng', can: ['dulieu'],
    chuyen: 'Cuối ngày két lệch tiền. Đơn nào sai?',
    nguyenLy: 'Nói rõ mình cần kết quả gì, còn đường đi lấy thì để máy lo.',
    congCu: 'SQL',
    ve: 'Năm câu truy vấn', veMoTa: 'Năm câu trả lời được câu hỏi của chủ quán.',
    bai: ['S08'], phu: 'du', choi: [qm(3, 'Két hụt tiền')],
  },
  api: {
    nhan: 'Máy chủ', ten: 'Đặt một người đứng giữa', can: ['ma', 'dulieu', 'hoi'],
    chuyen: 'Ba điện thoại cùng gửi đơn. Ai nhận, ai kiểm tra, ai từ chối?',
    nguyenLy: 'Khách không chạm thẳng vào dữ liệu. Có một bên đứng giữa nhận yêu cầu và kiểm tra.',
    congCu: 'REST, GraphQL, Express, FastAPI',
    ve: 'Sơ đồ ba tầng', veMoTa: 'Ba tầng, kèm bảng yêu cầu: gửi gì lên, nhận lại gì.',
    bai: ['A04'], phu: 'mot-phan', choi: [qm(6, 'Máy tính bảng mất mạng')],
    doc: [{ ten: 'MDN: Tổng quan HTTP', href: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview' }],
  },
  sodo: {
    nhan: 'Sơ đồ', ten: 'Vẽ sơ đồ kiến trúc', can: ['api'],
    chuyen: 'Bạn nói miệng ba phút mà cả nhóm vẫn chưa hiểu hệ thống có gì.',
    nguyenLy: 'Mỗi hình trả lời một câu hỏi. Mũi tên nào cũng phải có chữ.',
    congCu: 'C4, UML, Mermaid',
    ve: 'Sơ đồ khối, tuần tự', veMoTa: 'Sơ đồ khối của cả hệ thống và sơ đồ tuần tự của một đơn hàng.',
    bai: ['AD67'], phu: 'mot-phan',
    doc: [
      { ten: 'Mô hình C4', href: 'https://c4model.com' },
      { ten: 'Mẫu kiến trúc của Azure', href: 'https://learn.microsoft.com/en-us/azure/architecture/' },
    ],
  },
  quyen: {
    nhan: 'Cổng có khoá', ten: 'Khoá cửa cho đúng người', can: ['api'],
    chuyen: 'Có người gõ mấy ký tự lạ vào ô ghi chú và được một ly miễn phí.',
    nguyenLy: 'Không tin thứ người dùng gửi lên. Ai làm việc gì thì chỉ có quyền cho việc đó.',
    congCu: 'JWT, OAuth, tường lửa',
    ve: 'Bảng quyền', veMoTa: 'Ai được xem gì, ai được sửa gì.',
    bai: ['A05'], sau: ['AD12'], phu: 'du', choi: [qm(8, 'Ly miễn phí'), qm(9, 'Chuông báo động')],
    doc: [{ ten: 'OWASP Top 10', href: 'https://owasp.org/projects/top-ten' }],
  },
  dunglan: {
    nhan: 'Sổ chống trùng', ten: 'Không trừ tiền hai lần', can: ['api', 'hoi'],
    chuyen: 'Mạng chậm, khách bấm Thanh toán hai lần.',
    nguyenLy: 'Việc gửi lại hai lần vẫn chỉ được tính một lần. Đã làm thì làm trọn, không dở dang.',
    congCu: 'Transaction, khoá chống trùng',
    ve: 'Sơ đồ thanh toán', veMoTa: 'Sơ đồ tuần tự của một lần thanh toán bị gửi lại.',
    bai: ['T01', 'AD11'], phu: 'du',
  },
  donggoi: {
    nhan: 'Gói mang đi', ten: 'Đóng gói và đưa lên mạng', can: ['api'],
    chuyen: 'Máy mình chạy được. Máy của bạn cùng nhóm thì không.',
    nguyenLy: 'Đóng gói cả môi trường, rồi đưa lên bằng một con đường lặp lại được.',
    congCu: 'Git, Docker, GitHub Actions',
    ve: 'Sơ đồ triển khai', veMoTa: 'Phần nào chạy ở đâu.',
    bai: ['SY04'], phu: 'mot-phan',
    doc: [
      { ten: 'Docker: bắt đầu', href: 'https://docs.docker.com/learn/' },
      { ten: 'The Twelve-Factor App', href: 'https://12factor.net/' },
    ],
  },
  do: {
    nhan: 'Bảng đo', ten: 'Đo trước khi sửa', can: ['api'],
    chuyen: 'Khách kêu app chậm. Chậm ở chỗ nào?',
    nguyenLy: 'Có số rồi mới sửa. Sửa xong thì đo lại.',
    congCu: 'Prometheus, Grafana, tệp nhật ký',
    ve: 'Bảng ba con số', veMoTa: 'Ba con số cần nhìn mỗi ngày và mức nào thì báo động.',
    bai: [], sau: ['Q04', 'P08'], phu: 'chua',
    doc: [{ ten: 'Prometheus: tổng quan', href: 'https://prometheus.io/docs/introduction/overview/' }],
  },
  chimuc: {
    nhan: 'Mục lục', ten: 'Tìm nhanh bằng chỉ mục', can: ['hoi'],
    chuyen: 'Tìm một đơn giữa 100.000 đơn mà phải lật từng tờ.',
    nguyenLy: 'Muốn đọc nhanh thì phải trả thêm công lúc ghi.',
    congCu: 'B+ tree, hash index',
    ve: 'Cây chỉ mục', veMoTa: 'Hai cách tìm cùng một đơn, kèm số dòng phải đọc.',
    bai: ['I04'], phu: 'du', choi: [qm(7, 'Tìm một đơn giữa 100.000 đơn')],
  },
  cache: {
    nhan: 'Kệ để sẵn', ten: 'Để sẵn thứ hay được hỏi', can: ['api', 'do'],
    chuyen: 'Một nghìn người cùng mở một tờ menu giống hệt nhau.',
    nguyenLy: 'Trả lời từ bản để sẵn thì nhanh, nhưng có lúc bản đó đã cũ.',
    congCu: 'Redis, CDN',
    ve: 'Bảng thứ để sẵn', veMoTa: 'Thứ gì để sẵn, để bao lâu, khi nào phải bỏ.',
    bai: ['I02'], sau: ['AD25'], phu: 'mot-phan',
    doc: [{ ten: 'Redis: bắt đầu', href: 'https://redis.io/docs/latest/get-started/' }],
  },
  hangdoi: {
    nhan: 'Hàng đợi', ten: 'Cho việc xếp hàng', can: ['api'],
    chuyen: '11 giờ rưỡi, ba trăm đơn đổ về cùng lúc.',
    nguyenLy: 'Nhận nhanh, làm dần. Việc đang chờ thì không được mất.',
    congCu: 'RabbitMQ, Kafka, Amazon SQS',
    ve: 'Sơ đồ hàng đợi', veMoTa: 'Ai bỏ việc vào, ai lấy việc ra, hỏng giữa chừng thì sao.',
    bai: [], sau: ['CT13'], phu: 'chua', choi: [qm(2, 'Giờ cao điểm')],
    doc: [{ ten: 'RabbitMQ: bài hướng dẫn', href: 'https://www.rabbitmq.com/tutorials' }],
  },
  nhieumay: {
    nhan: 'Ngã rẽ', ten: 'Chia khách cho nhiều máy', can: ['api', 'donggoi'],
    chuyen: 'Máy chủ duy nhất chết giữa giờ trưa.',
    nguyenLy: 'Máy nào cũng thay được cho nhau, thì hỏng một máy quán vẫn bán.',
    congCu: 'Nginx, bộ cân bằng tải',
    ve: 'Sơ đồ chia khách', veMoTa: 'Một ngã rẽ chia khách và hai máy chủ giống nhau.',
    bai: ['P01'], phu: 'mot-phan',
    doc: [{ ten: 'Nginx: hướng dẫn cho người mới', href: 'https://nginx.org/en/docs/beginners_guide.html' }],
  },
  bansao: {
    nhan: 'Bản sao', ten: 'Giữ thêm bản sao dữ liệu', can: ['dulieu'],
    chuyen: 'Ổ đĩa hỏng. Còn bản nào khác không?',
    nguyenLy: 'Nhiều bản thì khó mất, nhưng có lúc các bản lệch nhau. Xoá nhầm thì cần bản sao lưu cũ.',
    congCu: 'Replica, sao lưu định kỳ',
    ve: 'Kế hoạch khôi phục', veMoTa: 'Bản sao nằm ở đâu, mất bao lâu để khôi phục.',
    bai: ['P02'], sau: ['T06', 'P07', 'AD51'], phu: 'mot-phan',
  },
  chonha: {
    nhan: 'Chỗ chạy', ten: 'Chọn chỗ chạy và tính tiền', can: ['donggoi'],
    chuyen: 'Thuê một máy, thuê trọn gói, hay tự mua máy?',
    nguyenLy: 'Thuê càng trọn gói thì càng ít việc, nhưng ít quyền hơn và khó dời đi.',
    congCu: 'AWS, Azure, Vercel, máy tự quản',
    ve: 'Một trang quyết định', veMoTa: 'Chọn gì, vì sao, đổi lấy gì.',
    bai: [], sau: ['AD79'], phu: 'chua',
    doc: [{ ten: 'Azure: cây quyết định chọn chỗ chạy (tiếng Anh)', href: 'https://learn.microsoft.com/azure/architecture/guide/technology-choices/compute-decision-tree' }],
  },
};

/** Phần lõi: hệ thống nào cũng cần, dù dựng thứ gì và chạy ở đâu. */
export const LOI: readonly MaBuoc[] = ['vitri', 'usecase', 'ma', 'dulieu', 'hoi', 'api', 'sodo', 'quyen', 'donggoi'];

type ViecLam = { ten: string; ai: readonly number[]; di: readonly MaVat[] };
export type MaMuc = 'quan' | 'tracuu' | 'nhantin' | 'ai';
export type Muc = {
  ten: string;
  ngoai: string;
  them: readonly MaBuoc[];
  /** Người và bên ngoài trong sơ đồ use case; `ngoai` đứng bên phải. */
  nguoi: ReadonlyArray<{ ten: string; ngoai?: true }>;
  viec: readonly ViecLam[];
};

export const MUC_TIEU: Record<MaMuc, Muc> = {
  quan: {
    ten: 'app gọi món cho quán', ngoai: 'Thanh toán', them: ['dunglan', 'do'],
    nguoi: [{ ten: 'Khách' }, { ten: 'Nhân viên' }, { ten: 'Chủ quán' }, { ten: 'Thanh toán', ngoai: true }],
    viec: [
      { ten: 'Xem menu', ai: [0], di: ['vitri', 'quyen', 'api', 'cache'] },
      { ten: 'Gọi món', ai: [0], di: ['vitri', 'quyen', 'api', 'dulieu'] },
      { ten: 'Thanh toán', ai: [0, 3], di: ['vitri', 'quyen', 'api', 'dulieu', 'dunglan', 'dichvu'] },
      { ten: 'Nhận và làm đơn', ai: [1], di: ['quyen', 'api', 'hangdoi', 'dulieu'] },
      { ten: 'Xem doanh thu', ai: [2], di: ['quyen', 'api', 'dulieu', 'hoi'] },
    ],
  },
  tracuu: {
    ten: 'trang tra cứu lịch học', ngoai: 'Gửi email', them: ['do', 'chimuc', 'cache'],
    nguoi: [{ ten: 'Sinh viên' }, { ten: 'Phòng đào tạo' }, { ten: 'Gửi email', ngoai: true }],
    viec: [
      { ten: 'Tìm lớp học', ai: [0], di: ['vitri', 'quyen', 'api', 'dulieu', 'chimuc', 'hoi'] },
      { ten: 'Xem lịch tuần', ai: [0], di: ['vitri', 'quyen', 'api', 'cache'] },
      { ten: 'Nhận email nhắc lịch', ai: [0, 2], di: ['vitri', 'quyen', 'api', 'hangdoi', 'dichvu'] },
      { ten: 'Sửa lịch', ai: [1], di: ['quyen', 'api', 'dulieu'] },
    ],
  },
  nhantin: {
    ten: 'ứng dụng nhắn tin', ngoai: 'Thông báo', them: ['do', 'chimuc', 'hangdoi'],
    nguoi: [{ ten: 'Người dùng' }, { ten: 'Quản trị' }, { ten: 'Thông báo', ngoai: true }],
    viec: [
      { ten: 'Gửi tin nhắn', ai: [0], di: ['vitri', 'quyen', 'api', 'hangdoi', 'dulieu'] },
      { ten: 'Đọc lại tin cũ', ai: [0], di: ['vitri', 'quyen', 'api', 'dulieu', 'hoi', 'chimuc'] },
      { ten: 'Nhận thông báo', ai: [0, 2], di: ['vitri', 'api', 'hangdoi', 'dichvu'] },
      { ten: 'Chặn người lạ', ai: [0], di: ['vitri', 'quyen', 'api', 'dulieu'] },
      { ten: 'Gỡ tin vi phạm', ai: [1], di: ['quyen', 'api', 'dulieu'] },
    ],
  },
  ai: {
    ten: 'trợ lý AI cho câu lạc bộ', ngoai: 'Bên bán AI', them: ['do', 'hangdoi', 'cache'],
    nguoi: [{ ten: 'Thành viên' }, { ten: 'Ban chủ nhiệm' }, { ten: 'Bên bán AI', ngoai: true }],
    viec: [
      { ten: 'Hỏi một câu', ai: [0, 2], di: ['vitri', 'quyen', 'api', 'hangdoi', 'dichvu'] },
      { ten: 'Xem nguồn trả lời', ai: [0], di: ['vitri', 'quyen', 'api', 'dulieu'] },
      { ten: 'Nạp tài liệu mới', ai: [1], di: ['quyen', 'api', 'dulieu'] },
      { ten: 'Xem tiền AI tháng này', ai: [1], di: ['quyen', 'api', 'dulieu', 'hoi', 'do'] },
    ],
  },
};

export type MaCho = 'mot' | 'thue' | 'nhieu';
export const CHO_CHAY: Record<MaCho, { ten: string; doiLay: string; them: readonly MaBuoc[] }> = {
  mot: { ten: 'một máy', doiLay: 'Rẻ và dễ hiểu nhất. Máy hỏng thì mọi thứ dừng.', them: [] },
  thue: { ten: 'dịch vụ thuê trọn gói', doiLay: 'Bên cho thuê lo máy. Bạn vẫn lo dữ liệu, quyền và tiền.', them: ['chonha'] },
  nhieu: { ten: 'nhiều máy', doiLay: 'Hỏng một máy vẫn chạy. Phải học nhiều thứ hơn.', them: ['nhieumay', 'bansao', 'chonha'] },
};

export type MaBiet = 'ma' | 'erd' | 'sql' | 'web' | 'mang';
/** `nen: true` = biết việc này thì biết luôn mọi bài nền của nó. "Làm web có máy chủ" thì không: nhiều người làm web bằng
 *  thư viện có sẵn mà chưa từng viết SQL, nên chỉ tính các bài của đúng bước đó. */
export const DA_BIET: Record<MaBiet, { ten: string; buoc: readonly MaBuoc[]; nen: boolean }> = {
  ma: { ten: 'viết hàm và vòng lặp', buoc: ['ma'], nen: true },
  erd: { ten: 'vẽ ERD', buoc: ['dulieu'], nen: true },
  sql: { ten: 'viết SQL có JOIN', buoc: ['hoi'], nen: true },
  web: { ten: 'làm web có máy chủ', buoc: ['vitri', 'api'], nen: false },
  mang: { ten: 'đưa web lên mạng', buoc: ['donggoi'], nen: true },
};

/** Một câu thử cho mỗi bước có thể tự khai là đã biết. `dung` là thứ tự của đáp án đúng. */
export const CAU_THU: Partial<Record<MaBuoc, { hoi: string; chon: readonly string[]; dung: number; vi: string }>> = {
  ma: { hoi: 'Hàm cộng dồn từng số trong [2, 3, 4] rồi trả về tổng sau vòng lặp. Kết quả là mấy?', chon: ['4', '9', '234'], dung: 1, vi: '2 + 3 + 4 = 9.' },
  dulieu: { hoi: 'Một đơn có nhiều món, một món có trong nhiều đơn. Cần ít nhất mấy bảng?', chon: ['1', '2', '3'], dung: 2, vi: 'Đơn, món, và một bảng nối ghi món nào nằm trong đơn nào.' },
  hoi: { hoi: 'Lan có trong bảng khách nhưng chưa mua gì. INNER JOIN với bảng đơn thì có dòng của Lan không?', chon: ['Có', 'Không', 'Tuỳ máy'], dung: 1, vi: 'INNER JOIN chỉ giữ dòng khớp ở cả hai bảng.' },
  vitri: { hoi: 'App gọi món cần biết món nào đã hết. Nó hỏi ai?', chon: ['Máy chủ', 'Máy của khách khác', 'Không cần hỏi'], dung: 0, vi: 'Máy chủ giữ câu trả lời chung cho mọi khách.' },
  api: { hoi: 'App trên điện thoại gửi giá 0 đồng lên. Ai phải chặn?', chon: ['App', 'Máy chủ', 'Khách'], dung: 1, vi: 'App nằm trong tay khách nên sửa được. Máy chủ phải tự kiểm tra lại.' },
  donggoi: { hoi: 'Máy bạn chạy, máy khác báo thiếu thư viện. Nên sửa ở đâu?', chon: ['Cài tay trên từng máy', 'Ghi thư viện vào gói đưa lên', 'Đổi ngôn ngữ'], dung: 1, vi: 'Gói tự mang đủ thứ nó cần thì máy nào cũng chạy giống nhau.' },
};

// ─────────────────────────── thử cho hỏng ───────────────────────────

export type MaHong = 'dong' | 'chet' | 'hai' | 'do' | 'dia';
export type Hong = {
  ten: string;
  /** Phần gãy khi thiếu `cuu`; `vo` = phần đó hỏng hẳn dù có cứu được hệ thống. */
  yeu: MaBuoc;
  vo?: true;
  cuu: MaBuoc;
  di: readonly MaVat[];
  gay: string;
  chiu: string;
};

const HONG: Record<MaHong, Hong> = {
  dong: { ten: '300 đơn cùng lúc', yeu: 'api', cuu: 'hangdoi', di: ['vitri', 'quyen', 'api', 'hangdoi'], gay: 'Máy chủ nghẽn. Đơn đến sau phải chờ rồi rớt.', chiu: 'Đơn vào hàng đợi và được làm dần. Khách chờ lâu hơn nhưng không mất đơn.' },
  chet: { ten: 'Máy chủ hỏng', yeu: 'api', vo: true, cuu: 'nhieumay', di: ['vitri', 'quyen', 'nhieumay', 'api'], gay: 'Chỉ có một máy chủ, nên cả quán ngừng nhận đơn.', chiu: 'Ngã rẽ chuyển mọi người sang máy còn lại. Quán vẫn bán.' },
  hai: { ten: 'Trả tiền hai lần', yeu: 'dulieu', cuu: 'dunglan', di: ['vitri', 'quyen', 'api', 'dulieu', 'dunglan'], gay: 'Hai yêu cầu giống nhau thành hai lần trừ tiền.', chiu: 'Lần thứ hai mang cùng mã đơn, nên hệ thống trả lại kết quả cũ và không trừ thêm.' },
  do: { ten: 'Dò mật khẩu', yeu: 'api', cuu: 'quyen', di: ['vitri', 'quyen'], gay: 'Không có ai canh cửa. Kẻ lạ thử bao nhiêu lần cũng được.', chiu: 'Sai vài lần thì bị chặn, và có vào được cũng chỉ thấy phần của tài khoản đó.' },
  dia: { ten: 'Ổ đĩa hỏng', yeu: 'dulieu', vo: true, cuu: 'bansao', di: ['api', 'dulieu', 'bansao'], gay: 'Mất hết đơn cũ. Không còn bản nào để lấy lại.', chiu: 'Chuyển sang bản sao. Vài đơn vừa ghi có thể chưa kịp chép sang.' },
};

/** Mỗi mục tiêu kể chuyện hỏng theo cách của nó; `null` = mục tiêu này không có chuyện đó. */
const HONG_RIENG: Record<MaMuc, Partial<Record<MaHong, Partial<Hong> | null>>> = {
  quan: {},
  tracuu: {
    hai: null,
    dong: { ten: '5.000 người xem cùng lúc', yeu: 'dulieu', cuu: 'cache', di: ['vitri', 'quyen', 'api', 'cache', 'dulieu'], gay: 'Ai cũng hỏi kho dữ liệu cùng một câu. Kho nghẽn, trang quay mãi.', chiu: 'Câu hỏi giống nhau được trả từ kệ để sẵn. Kho dữ liệu chỉ phải trả lời vài lần.' },
    chet: { gay: 'Chỉ có một máy chủ, nên không ai tra được lịch.', chiu: 'Ngã rẽ chuyển mọi người sang máy còn lại. Trang vẫn mở được.' },
    dia: { gay: 'Mất hết lịch đã nhập. Không còn bản nào để lấy lại.', chiu: 'Chuyển sang bản sao. Vài chỗ vừa sửa có thể chưa kịp chép sang.' },
  },
  nhantin: {
    hai: null,
    dong: { ten: '10.000 tin cùng lúc', gay: 'Máy chủ nghẽn. Tin gửi sau bị rớt.', chiu: 'Tin vào hàng đợi và được gửi dần. Đến chậm hơn nhưng không mất.' },
    chet: { gay: 'Chỉ có một máy chủ, nên không ai gửi được tin.', chiu: 'Ngã rẽ chuyển mọi người sang máy còn lại. Vẫn nhắn được.' },
    dia: { gay: 'Mất hết tin cũ. Không còn bản nào để lấy lại.', chiu: 'Chuyển sang bản sao. Vài tin vừa gửi có thể chưa kịp chép sang.' },
  },
  ai: {
    hai: null,
    dong: { ten: '200 câu hỏi cùng lúc', gay: 'Bên bán AI chặn vì bị hỏi quá nhanh. Câu đến sau báo lỗi.', chiu: 'Câu hỏi vào hàng đợi và được trả lời dần. Chờ lâu hơn nhưng ai cũng có câu trả lời.' },
    chet: { gay: 'Chỉ có một máy chủ, nên trợ lý ngừng trả lời.', chiu: 'Ngã rẽ chuyển mọi người sang máy còn lại. Trợ lý vẫn trả lời.' },
    dia: { gay: 'Mất hết tài liệu đã nạp. Không còn bản nào để lấy lại.', chiu: 'Chuyển sang bản sao. Vài tài liệu vừa nạp có thể chưa kịp chép sang.' },
  },
};

export function cacHong(muc: MaMuc): Array<Hong & { id: MaHong }> {
  return (Object.keys(HONG) as MaHong[])
    .filter((k) => HONG_RIENG[muc][k] !== null)
    .map((k) => ({ ...HONG[k], ...HONG_RIENG[muc][k], id: k }));
}

// ─────────────────────────── luật xếp lộ trình ───────────────────────────

export type LoTrinh = {
  muc: MaMuc;
  cho: MaCho;
  biet: readonly MaBiet[];
  /** Bước người học tự thêm, tự bỏ so với gợi ý. */
  them: readonly MaBuoc[];
  bo: readonly MaBuoc[];
  /** Thứ tự đang xếp: chỉ gồm các bước có trong lộ trình. */
  thu: readonly MaBuoc[];
  xong: readonly MaBuoc[];
  /** Bài người học bấm "mình biết rồi" ở thẻ gợi ý. */
  bietBai: readonly string[];
  /** Dấu của những lần vướng (`CauVuong.dau`) mà người học bấm "mình ôn rồi": không nhắc lại đúng lần đó. */
  daOn: readonly string[];
  /** Số bài định học mỗi tuần, chỉ dùng để ước tính bao lâu thì xong. */
  moiTuan: number;
};

export const MOI_TUAN = [2, 3, 5, 7, 10] as const;

export const buocDaBiet = (l: LoTrinh): MaBuoc[] => l.biet.flatMap((k) => [...DA_BIET[k].buoc]);

const canCo = (l: LoTrinh): MaBuoc[] =>
  MA_BUOC.filter(
    (m) => !l.bo.includes(m) && (LOI.includes(m) || MUC_TIEU[l.muc].them.includes(m) || CHO_CHAY[l.cho].them.includes(m) || l.them.includes(m)),
  );

/**
 * Thứ tự gợi ý. Góc học đưa người mới vào Python trước, trừ mục tiêu cơ sở dữ liệu (`tracuu`), nên lộ trình cũng vậy: hai màn
 * mà mở đầu bằng hai khoá khác nhau thì người mới không biết nghe bên nào.
 */
const THU_GOC = (muc: MaMuc): readonly MaBuoc[] => (muc === 'tracuu' ? MA_BUOC : ['ma', ...MA_BUOC.filter((m) => m !== 'ma')]);

/** Giữ thứ tự người học đã xếp; bước mới chen vào sau các bước nó cần. */
export function chuan(l: LoTrinh): LoTrinh {
  const goc = THU_GOC(l.muc);
  const can = canCo(l).sort((a, b) => goc.indexOf(a) - goc.indexOf(b));
  const thu = l.thu.filter((m, i) => can.includes(m) && l.thu.indexOf(m) === i);
  for (const m of can) {
    if (thu.includes(m)) continue;
    let i = thu.findIndex((x) => goc.indexOf(x) > goc.indexOf(m));
    if (i < 0) i = thu.length;
    for (const r of BUOC[m].can) i = Math.max(i, thu.indexOf(r) + 1);
    thu.splice(i, 0, m);
  }
  return { ...l, thu };
}

export const loTrinhMau = (muc: MaMuc = 'quan', cho: MaCho = 'mot'): LoTrinh =>
  chuan({ muc, cho, biet: [], them: [], bo: [], thu: [], xong: [], bietBai: [], daOn: [], moiTuan: 3 });

/** Về đúng gợi ý ban đầu của mục tiêu và chỗ chạy đang chọn; phần đã biết và đã xong giữ nguyên. */
export const veGoiY = (l: LoTrinh): LoTrinh => chuan({ ...l, them: [], bo: [], thu: [] });

export const daSua = (l: LoTrinh): boolean => veGoiY(l).thu.join() !== l.thu.join();

/** Người học tự đổi thứ tự các bước (thêm hay bỏ bước thì chưa tính). */
export const tuXep = (l: LoTrinh): boolean => chuan({ ...l, thu: [] }).thu.join() !== l.thu.join();

function theoDieuKien(thu: readonly MaBuoc[], bat: readonly MaBuoc[]): MaBuoc[] {
  const ra: MaBuoc[] = [];
  const di = (m: MaBuoc) => {
    if (ra.includes(m) || !thu.includes(m)) return;
    BUOC[m].can.forEach(di);
    ra.push(m);
  };
  bat.forEach(di);
  return ra;
}

/** Bước nào cũng đứng sau thứ nó cần, còn lại giữ nguyên ý người học. */
export const xepLai = (l: LoTrinh): LoTrinh => ({ ...l, thu: theoDieuKien(l.thu, l.thu) });

export const boBuoc = (l: LoTrinh, m: MaBuoc): LoTrinh => ({
  ...l,
  bo: l.bo.includes(m) ? l.bo : [...l.bo, m],
  them: l.them.filter((x) => x !== m),
  thu: l.thu.filter((x) => x !== m),
});

export const themBuoc = (l: LoTrinh, m: MaBuoc): LoTrinh =>
  chuan({ ...l, bo: l.bo.filter((x) => x !== m), them: l.them.includes(m) ? l.them : [...l.them, m] });

/** Đưa một bước lên sớm nhất có thể: chỉ các bước nó cần mới đứng trước. */
export function lenDau(l: LoTrinh, m: MaBuoc): LoTrinh {
  const co = themBuoc(l, m);
  const can = theoDieuKien(co.thu, [m]);
  /* Giữ thứ tự người học đang có; chỉ đảo khi thứ tự đó làm hỏng điều kiện. */
  const dau = theoDieuKien(co.thu, co.thu.filter((x) => can.includes(x)));
  return { ...co, thu: [...dau, ...co.thu.filter((x) => !dau.includes(x))] };
}

export function chuyen(l: LoTrinh, m: MaBuoc, toi: number): LoTrinh {
  const con = l.thu.filter((x) => x !== m);
  const i = Math.max(0, Math.min(con.length, toi));
  return { ...l, thu: [...con.slice(0, i), m, ...con.slice(i)] };
}

export type LoiNhac = { sua: boolean; chu: string };

/** Lời nhắc khi một bước đứng trước thứ nó cần, hoặc thứ nó cần đã bị bỏ. Không bao giờ khoá. */
export function loiNhac(l: LoTrinh): Partial<Record<MaBuoc, LoiNhac>> {
  const ok = new Set<MaBuoc>([...buocDaBiet(l), ...l.xong]);
  const ra: Partial<Record<MaBuoc, LoiNhac>> = {};
  l.thu.forEach((m, i) => {
    if (ok.has(m)) return;
    const thieu = BUOC[m].can.filter((r) => !ok.has(r));
    const sau = thieu.find((r) => l.thu.indexOf(r) > i);
    const bo = thieu.find((r) => !l.thu.includes(r));
    if (sau) ra[m] = { sua: true, chu: `Nên học “${BUOC[sau].ten}” trước.` };
    else if (bo) ra[m] = { sua: false, chu: `Bạn đã bỏ “${BUOC[bo].ten}”, nên bước này sẽ khó hơn.` };
  });
  return ra;
}

/** Mốc trên đường: đứng sau bước cuối cùng của nhóm nó chờ, tính theo thứ tự người học đang xếp. */
export const MOC: ReadonlyArray<{ ten: string; cho: readonly MaBuoc[] }> = [
  { ten: 'Mốc 1 · Vẽ được hệ thống trên giấy', cho: ['vitri', 'usecase', 'dulieu'] },
  { ten: 'Mốc 2 · Có người dùng được', cho: ['api', 'quyen', 'donggoi'] },
];

export function mocTheoThuTu(l: LoTrinh): Array<{ ten: string; sau: number }> {
  const ra: Array<{ ten: string; sau: number }> = [];
  for (const m of MOC) {
    const vi = m.cho.map((x) => l.thu.indexOf(x));
    /* Bỏ một bước của mốc thì mốc đó không còn đúng nữa; hai mốc dồn vào một chỗ hoặc dính vào đích thì chỉ giữ mốc sau. */
    if (vi.some((i) => i < 0)) continue;
    const sau = Math.max(...vi);
    if (sau >= l.thu.length - 1) continue;
    const trung = ra.findIndex((x) => x.sau >= sau);
    if (trung >= 0) ra.splice(trung, 1);
    ra.push({ ten: m.ten, sau });
  }
  return ra;
}

// ─────────────────────────── lưu trên máy ───────────────────────────

const KHOA_LUU = 'pe-lo-trinh:cua-ban';
/** Tài khoản thật có ngăn riêng, cùng cách với câu trả lời khảo sát (ho-so/kho.ts): hai người dùng chung máy không đè nhau. */
const chuMay = (): Chu => chuTuToken(phienTrongMay().access);
const khoaCua = (chu: Chu) => (chu?.that ? `${KHOA_LUU}:u${chu.id}` : KHOA_LUU);
type Kho = Pick<Storage, 'getItem' | 'setItem'>;
function khoMay(): Kho | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Dữ liệu hỏng hoặc của bản cũ thì bỏ phần lạ, phần còn đúng vẫn giữ. */
export function docLoTrinh(kho: Kho | null = khoMay(), chu: Chu = chuMay()): LoTrinh | null {
  try {
    /* Tài khoản mới tạo thì nhận lộ trình đã xếp lúc còn là khách trên máy này. */
    const t = JSON.parse(kho?.getItem(khoaCua(chu)) ?? kho?.getItem(KHOA_LUU) ?? 'null') as Record<string, unknown> | null;
    if (!t || typeof t !== 'object' || Array.isArray(t)) return null;
    const ds = <T extends string>(v: unknown, hop: readonly T[]): T[] =>
      Array.isArray(v) ? [...new Set(v)].filter((x): x is T => hop.includes(x as T)) : [];
    const maBai = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v)].filter((x): x is string => typeof x === 'string' && /^[A-Z]+\d+$/.test(x)) : []);
    if (typeof t.muc !== 'string' || !Object.hasOwn(MUC_TIEU, t.muc)) return null;
    return chuan({
      muc: t.muc as MaMuc,
      cho: typeof t.cho === 'string' && Object.hasOwn(CHO_CHAY, t.cho) ? (t.cho as MaCho) : 'mot',
      biet: ds(t.biet, Object.keys(DA_BIET) as MaBiet[]),
      them: ds(t.them, MA_BUOC),
      bo: ds(t.bo, MA_BUOC),
      thu: ds(t.thu, MA_BUOC),
      xong: ds(t.xong, MA_BUOC),
      bietBai: maBai(t.bietBai),
      daOn: Array.isArray(t.daOn) ? [...new Set(t.daOn)].filter((x): x is string => typeof x === 'string' && /^[a-z-]+:[\w./-]{1,80}@\d+$/.test(x)) : [],
      moiTuan: MOI_TUAN.includes(t.moiTuan as (typeof MOI_TUAN)[number]) ? (t.moiTuan as number) : 3,
    });
  } catch {
    return null;
  }
}

export function ghiLoTrinh(l: LoTrinh, kho: Kho | null = khoMay(), chu: Chu = chuMay()): boolean {
  if (!kho) return false;
  try {
    kho.setItem(khoaCua(chu), JSON.stringify(l));
    return true;
  } catch {
    return false;
  }
}
