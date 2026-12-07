/**
 * LỘ TRÌNH NGHỀ BACKEND — nội dung và bản đồ.
 *
 * Nội dung do nhóm Programming EDU tự soạn (KHÔNG lấy từ roadmap.sh: giấy phép của họ
 * không cho đăng lại). Cách dùng thì theo lối quen thuộc: một đường chính, các nhánh,
 * bấm một mục để xem giải thích, bài học của mình và tài liệu miễn phí.
 *
 * Thêm hay đổi một mục:
 *  · `id` là khoá lưu trạng thái trên máy người học — đừng đổi khi chỉ sửa chữ.
 *  · `bai` trỏ bài của mình bằng MÃ BÀI (không phải số thứ tự), nên giáo trình xếp lại
 *    thì liên kết vẫn đúng; ca kiểm đỏ nếu mã không còn tồn tại.
 *  · Toạ độ là của bản đồ rộng `RONG`; ca kiểm đỏ nếu hai ô đè nhau hay lòi khỏi giấy.
 */
import { taoBanDo, type BanDo } from './ban-do.ts';

export type KhoaCoBai = 'python_advanced' | 'database' | 'database_advanced';

export type Muc = {
  ten: string;
  moTa: string;
  /** Bài của Programming EDU dạy đúng kỹ năng này, theo mã bài. */
  bai?: Partial<Record<KhoaCoBai, string[]>>;
  /** Tài liệu miễn phí, ưu tiên tài liệu chính thức. */
  doc: Array<[string, string]>;
};

const MDN = 'https://developer.mozilla.org/en-US/docs/';
const PG = 'https://www.postgresql.org/docs/current/';
const PY = 'https://docs.python.org/3/';
const OWASP = 'https://cheatsheetseries.owasp.org/cheatsheets/';

export const MUC: Record<string, Muc> = {
  internet: { ten: 'Internet', moTa: 'Máy của người dùng và máy chủ của bạn nói chuyện qua mạng. Nắm đường đi của một yêu cầu thì mới gỡ được lỗi "web không vào được".', doc: [['MDN: HTTP', `${MDN}Web/HTTP`]] },
  'internet-hoat-dong': { ten: 'Internet hoạt động ra sao', moTa: 'Gói tin, địa chỉ IP, bộ định tuyến và cổng: dữ liệu đi từ máy này tới máy kia như thế nào.', doc: [['MDN: How does the Internet work?', `${MDN}Learn_web_development/Howto/Web_mechanics/How_does_the_Internet_work`]] },
  http: { ten: 'HTTP và HTTPS', moTa: 'Phương thức, mã trạng thái, header và thân của yêu cầu, và vì sao bản có HTTPS mới được dùng thật.', doc: [['MDN: Tổng quan HTTP', `${MDN}Web/HTTP/Guides/Overview`], ['MDN: HTTPS', `${MDN}Glossary/HTTPS`]] },
  dns: { ten: 'DNS và tên miền', moTa: 'Tên miền được đổi thành địa chỉ IP ra sao, bản ghi A và CNAME dùng làm gì.', doc: [['MDN: DNS', `${MDN}Glossary/DNS`]] },
  'may-chu-web': { ten: 'Máy chủ web', moTa: 'Chương trình nhận yêu cầu, trả tệp tĩnh hoặc chuyển tiếp vào ứng dụng của bạn.', doc: [['MDN: What is a web server?', `${MDN}Learn_web_development/Howto/Web_mechanics/What_is_a_web_server`], ['nginx: Beginner’s guide', 'https://nginx.org/en/docs/beginners_guide.html']] },
  'trinh-duyet': { ten: 'Trình duyệt gửi yêu cầu', moTa: 'Từ lúc gõ địa chỉ tới lúc trang hiện ra: phân giải tên, bắt tay, tải và dựng trang.', doc: [['MDN: How browsers work', `${MDN}Web/Performance/Guides/How_browsers_work`]] },

  'ngon-ngu': { ten: 'Ngôn ngữ lập trình', moTa: 'Chọn một ngôn ngữ máy chủ và học cho chắc. Đổi ngôn ngữ sau này dễ hơn nhiều so với học nửa vời ba ngôn ngữ.', doc: [['MDN: Lập trình phía máy chủ', `${MDN}Learn_web_development/Extensions/Server-side/First_steps`]] },
  python: { ten: 'Python', moTa: 'Cú pháp gọn, thư viện nhiều, dùng được cho web, dữ liệu và tự động hoá. Programming EDU dạy đầy đủ ngôn ngữ này.', bai: { python_advanced: ['PY01', 'PY02', 'PY04'] }, doc: [['Python: Tutorial', `${PY}tutorial/`]] },
  java: { ten: 'Java', moTa: 'Phổ biến ở hệ thống doanh nghiệp lớn, kiểu tĩnh, hệ sinh thái Spring.', doc: [['dev.java: Learn Java', 'https://dev.java/learn/']] },
  go: { ten: 'Go', moTa: 'Nhỏ gọn, chạy nhanh, mạnh về dịch vụ mạng và xử lý đồng thời.', doc: [['A Tour of Go', 'https://go.dev/tour/']] },
  javascript: { ten: 'JavaScript', moTa: 'Chạy trên máy chủ bằng Node.js, cùng ngôn ngữ với phần giao diện web.', doc: [['Node.js: Learn', 'https://nodejs.org/learn']] },
  csharp: { ten: 'C#', moTa: 'Ngôn ngữ chính của nền tảng .NET, dùng nhiều ở doanh nghiệp.', doc: [['Microsoft Learn: C#', 'https://learn.microsoft.com/en-us/dotnet/csharp/']] },
  php: { ten: 'PHP', moTa: 'Chạy phần lớn các trang dùng WordPress và Laravel.', doc: [['PHP: Getting started', 'https://www.php.net/manual/en/getting-started.php']] },
  'cu-phap': { ten: 'Cú pháp và kiểu dữ liệu', moTa: 'Biến, số, chuỗi, điều kiện, list và dictionary: nguyên liệu của mọi chương trình.', bai: { python_advanced: ['PY04', 'PY05', 'PY06', 'PY09', 'PY10', 'PY12'] }, doc: [['Python: An informal introduction', `${PY}tutorial/introduction.html`]] },
  'ham-ngoai-le': { ten: 'Hàm và ngoại lệ', moTa: 'Gói việc thành hàm, trả kết quả, và xử lý lỗi thay vì để chương trình sập.', bai: { python_advanced: ['PY16', 'PY17', 'PY18'] }, doc: [['Python: Control flow and functions', `${PY}tutorial/controlflow.html`], ['Python: Errors and exceptions', `${PY}tutorial/errors.html`]] },
  oop: { ten: 'Hướng đối tượng', moTa: 'Class, object, kế thừa và giữ cho trạng thái luôn hợp lệ.', bai: { python_advanced: ['SY05', 'SY06', 'SY07', 'SY09', 'SY10'] }, doc: [['Python: Classes', `${PY}tutorial/classes.html`]] },
  module: { ten: 'Module và package', moTa: 'Chia mã thành tệp và gói để dự án lớn lên mà vẫn tìm được thứ cần sửa.', bai: { python_advanced: ['SY11', 'SY12'] }, doc: [['Python: Modules', `${PY}tutorial/modules.html`]] },

  'phien-ban': { ten: 'Quản lý phiên bản', moTa: 'Lưu lịch sử thay đổi, quay lại được, và làm chung mà không ghi đè nhau.', doc: [['Pro Git: About version control', 'https://git-scm.com/book/en/v2/Getting-Started-About-Version-Control']] },
  git: { ten: 'Git', moTa: 'Commit, nhánh, gộp và xử lý xung đột.', bai: { python_advanced: ['SY04'] }, doc: [['Pro Git (sách miễn phí)', 'https://git-scm.com/book/en/v2']] },
  'noi-luu-ma': { ten: 'Nơi lưu mã', moTa: 'Kho từ xa để chia sẻ mã, xem lại thay đổi và chạy kiểm tự động.', doc: [['GitHub Docs: Get started', 'https://docs.github.com/en/get-started']] },
  github: { ten: 'GitHub', moTa: 'Pull request, issue và hồ sơ dự án mà nhà tuyển dụng xem được.', bai: { python_advanced: ['SY04'] }, doc: [['GitHub Docs: What is GitHub?', 'https://docs.github.com/en/get-started/start-your-journey/what-is-github']] },
  gitlab: { ten: 'GitLab', moTa: 'Tương tự GitHub, hay gặp ở công ty tự vận hành máy chủ mã.', doc: [['GitLab: Tutorials', 'https://docs.gitlab.com/tutorials/']] },
  linux: { ten: 'Dòng lệnh Linux', moTa: 'Máy chủ thường chạy Linux: di chuyển thư mục, đọc log, quản lý tiến trình.', doc: [['Ubuntu: Command line for beginners', 'https://ubuntu.com/tutorials/command-line-for-beginners']] },
  debugger: { ten: 'Trình gỡ lỗi', moTa: 'Dừng chương trình giữa chừng và nhìn giá trị biến, thay vì đoán bằng print.', doc: [['Python: pdb', `${PY}library/pdb.html`], ['VS Code: Debugging', 'https://code.visualstudio.com/docs/debugtest/debugging']] },
  regex: { ten: 'Biểu thức chính quy', moTa: 'Tìm và sửa theo mẫu chữ: kiểm email, bóc số trong log.', bai: { python_advanced: ['SY03'] }, doc: [['Python: Regular expression HOWTO', `${PY}howto/regex.html`]] },

  csdl: { ten: 'Cơ sở dữ liệu quan hệ', moTa: 'Nơi sản phẩm giữ dữ liệu thật. Bảng, khoá và ràng buộc quyết định dữ liệu có đáng tin không.', bai: { database: ['C01', 'C02', 'C03'] }, doc: [['PostgreSQL: Tutorial', `${PG}tutorial.html`]] },
  postgresql: { ten: 'PostgreSQL', moTa: 'Hệ quản trị mã nguồn mở nhiều tính năng, lựa chọn mặc định tốt.', bai: { database: ['O07'], database_advanced: ['AD55', 'AD56'] }, doc: [['PostgreSQL: Documentation', PG]] },
  mysql: { ten: 'MySQL', moTa: 'Rất phổ biến cho web. Khoá Database của mình thực hành trên MySQL.', bai: { database: ['S01'] }, doc: [['MySQL: Tutorial', 'https://dev.mysql.com/doc/refman/8.4/en/tutorial.html']] },
  sqlite: { ten: 'SQLite', moTa: 'Cơ sở dữ liệu nằm trong một tệp, hợp để học, thử và ứng dụng nhỏ.', doc: [['SQLite: Documentation', 'https://sqlite.org/docs.html']] },
  select: { ten: 'SELECT và lọc', moTa: 'Chọn cột, lọc hàng, xử lý ô trống, sắp xếp và giới hạn kết quả.', bai: { database: ['S04', 'S05', 'S06'] }, doc: [['PostgreSQL: Querying a table', `${PG}tutorial-select.html`]] },
  join: { ten: 'JOIN', moTa: 'Ghép các bảng theo cột chung để trả lời câu hỏi cần dữ liệu từ nhiều nơi. Cần hiểu INNER, LEFT JOIN và số dòng kết quả thay đổi ra sao.', bai: { database: ['S08', 'S09'], python_advanced: ['PD16', 'PD17'] }, doc: [['PostgreSQL: Joins between tables', `${PG}tutorial-join.html`], ['MySQL: JOIN clause', 'https://dev.mysql.com/doc/refman/8.4/en/join.html']] },
  'gom-nhom': { ten: 'Gom nhóm', moTa: 'COUNT, SUM, GROUP BY và HAVING: từ từng dòng ra con số tổng hợp.', bai: { database: ['S07'], python_advanced: ['PD14'] }, doc: [['PostgreSQL: Aggregate functions', `${PG}tutorial-agg.html`]] },
  'thiet-ke': { ten: 'Thiết kế, chuẩn hoá', moTa: 'Từ yêu cầu ra sơ đồ thực thể, khoá, và chuẩn hoá để không lưu trùng.', bai: { database: ['D01', 'D05', 'D06'] }, doc: [['PostgreSQL: Data definition', `${PG}ddl.html`]] },
  'giao-dich': { ten: 'Giao dịch', moTa: 'Một nhóm thao tác hoặc thành công cả hoặc không gì cả; mức cô lập và khoá khi nhiều người cùng ghi.', bai: { database: ['T01', 'T02', 'T03', 'T05'] }, doc: [['PostgreSQL: Transactions', `${PG}tutorial-transactions.html`]] },
  'chi-muc': { ten: 'Chỉ mục, B+ tree', moTa: 'Vì sao một truy vấn chậm bỗng nhanh, và cái giá phải trả khi ghi.', bai: { database: ['I04', 'I05', 'I06'] }, doc: [['PostgreSQL: Indexes', `${PG}indexes.html`]] },

  api: { ten: 'API', moTa: 'Hợp đồng giữa máy chủ và nơi gọi nó: nhận gì, trả gì, lỗi ra sao.', doc: [['MDN: Introduction to web APIs', `${MDN}Learn_web_development/Extensions/Client-side_APIs/Introduction`]] },
  rest: { ten: 'REST', moTa: 'Đặt tên tài nguyên, dùng đúng phương thức và mã trạng thái HTTP.', doc: [['MDN: REST', `${MDN}Glossary/REST`]] },
  json: { ten: 'JSON', moTa: 'Định dạng trao đổi dữ liệu mặc định của web.', bai: { database: ['A01'], python_advanced: ['SY21'] }, doc: [['json.org', 'https://www.json.org/json-en.html']] },
  graphql: { ten: 'GraphQL', moTa: 'Nơi gọi tự chọn đúng các trường cần lấy.', doc: [['GraphQL: Learn', 'https://graphql.org/learn/']] },
  grpc: { ten: 'gRPC', moTa: 'Gọi hàm giữa các dịch vụ bằng giao thức nhị phân, có khai báo kiểu.', doc: [['gRPC: Introduction', 'https://grpc.io/docs/what-is-grpc/introduction/']] },
  phien: { ten: 'Phiên đăng nhập', moTa: 'Máy chủ nhớ người dùng bằng cookie phiên: đặt cờ an toàn, hết hạn và đăng xuất.', doc: [['MDN: Cookies', `${MDN}Web/HTTP/Guides/Cookies`], ['OWASP: Session management', `${OWASP}Session_Management_Cheat_Sheet.html`]] },
  jwt: { ten: 'JWT', moTa: 'Mã thông báo có chữ ký. Cần biết khi nào hợp và vì sao khó thu hồi.', doc: [['jwt.io: Introduction', 'https://www.jwt.io/introduction']] },
  oauth: { ten: 'OAuth', moTa: 'Cho người dùng đăng nhập bằng tài khoản khác mà không đưa mật khẩu cho bạn.', doc: [['oauth.net: OAuth 2.0', 'https://oauth.net/2/']] },

  cache: { ten: 'Bộ nhớ đệm', moTa: 'Giữ sẵn kết quả hay dùng để trả nhanh hơn; phần khó là biết khi nào nó đã cũ.', doc: [['MDN: HTTP caching', `${MDN}Web/HTTP/Guides/Caching`]] },
  'dem-http': { ten: 'Đệm ở HTTP', moTa: 'Cache-Control và ETag để trình duyệt và mạng phân phối nội dung đỡ phải hỏi lại.', doc: [['MDN: HTTP caching', `${MDN}Web/HTTP/Guides/Caching`]] },
  redis: { ten: 'Redis', moTa: 'Kho khoá–giá trị trong bộ nhớ, hay dùng làm cache, phiên và hàng đợi nhỏ.', doc: [['Redis: Get started', 'https://redis.io/docs/latest/get-started/']] },
  memcached: { ten: 'Memcached', moTa: 'Cache trong bộ nhớ đơn giản, chỉ làm một việc.', doc: [['Memcached: Documentation', 'https://docs.memcached.org/']] },

  'an-toan': { ten: 'An toàn web', moTa: 'Máy chủ mở ra Internet thì sẽ bị thử. Biết các lỗi hay gặp trước khi người khác tìm ra.', doc: [['MDN: Web security', `${MDN}Web/Security`]] },
  tls: { ten: 'HTTPS, TLS', moTa: 'Mã hoá đường truyền và chứng thư số.', doc: [['MDN: Transport Layer Security', `${MDN}Web/Security/Defenses/Transport_Layer_Security`]] },
  cors: { ten: 'CORS', moTa: 'Trình duyệt cho trang nguồn nào đọc phản hồi của bạn, và vì sao nó không thay được xác thực.', doc: [['MDN: CORS', `${MDN}Web/HTTP/Guides/CORS`]] },
  'bam-mat-khau': { ten: 'Băm mật khẩu', moTa: 'Không bao giờ lưu mật khẩu thô; dùng hàm băm chậm có muối.', doc: [['OWASP: Password storage', `${OWASP}Password_Storage_Cheat_Sheet.html`]] },
  'sql-injection': { ten: 'SQL injection', moTa: 'Chữ người dùng nhập không bao giờ được ghép thẳng vào câu SQL; luôn truyền tham số.', bai: { database: ['A05', 'S18'] }, doc: [['OWASP: SQL injection prevention', `${OWASP}SQL_Injection_Prevention_Cheat_Sheet.html`]] },
  owasp: { ten: 'OWASP Top 10', moTa: 'Danh sách mười nhóm rủi ro web hay gặp nhất, đọc để biết mình đang hở chỗ nào.', doc: [['OWASP Top 10', 'https://owasp.org/projects/top-ten']] },
  'phan-quyen': { ten: 'Phân quyền', moTa: 'Đăng nhập rồi vẫn phải kiểm người này có được làm việc này với dữ liệu này không.', bai: { database: ['S13'], database_advanced: ['AD12'] }, doc: [['OWASP: Authorization', `${OWASP}Authorization_Cheat_Sheet.html`]] },

  'kiem-thu': { ten: 'Kiểm thử', moTa: 'Máy tự kiểm lại sau mỗi lần sửa, để lỗi cũ không quay lại.', doc: [['pytest: Get started', 'https://docs.pytest.org/en/stable/getting-started.html']] },
  'don-vi': { ten: 'Kiểm thử đơn vị', moTa: 'Kiểm từng hàm với đầu vào bình thường, rỗng và sai.', doc: [['Python: unittest', `${PY}library/unittest.html`]] },
  'tich-hop': { ten: 'Kiểm thử tích hợp', moTa: 'Kiểm các phần ghép lại: ứng dụng, cơ sở dữ liệu, dịch vụ ngoài.', doc: [['Martin Fowler: Integration test', 'https://martinfowler.com/bliki/IntegrationTest.html']] },
  'gia-lap': { ten: 'Dữ liệu giả lập', moTa: 'Thay dịch vụ chậm hoặc tốn tiền bằng bản giả khi kiểm.', doc: [['Python: unittest.mock', `${PY}library/unittest.mock.html`]] },
  'nhat-ky': { ten: 'Ghi nhật ký', moTa: 'Ghi đủ để tìm ra chuyện gì đã xảy ra, mà không ghi mật khẩu hay dữ liệu riêng.', doc: [['Python: Logging HOWTO', `${PY}howto/logging.html`]] },

  'mo-rong': { ten: 'Mở rộng hệ thống', moTa: 'Khi một máy không đủ: tách việc, nhân bản và chia dữ liệu, cùng những rắc rối đi kèm.', bai: { database: ['P01', 'P02'] }, doc: [['The Twelve-Factor App', 'https://12factor.net/']] },
  nosql: { ten: 'NoSQL', moTa: 'Kho tài liệu, khoá–giá trị, đồ thị: chọn theo cách đọc ghi dữ liệu của bạn.', bai: { database: ['P03', 'B02'] }, doc: [['MongoDB: Manual', 'https://www.mongodb.com/docs/manual/']] },
  'nhan-ban': { ten: 'Nhân bản dữ liệu', moTa: 'Giữ nhiều bản để chịu lỗi và đọc nhiều hơn; đổi lại phải lo độ trễ giữa các bản.', bai: { database: ['P02', 'P07'] }, doc: [['PostgreSQL: High availability', `${PG}high-availability.html`]] },
  'phan-manh': { ten: 'Phân mảnh', moTa: 'Chia một bảng lớn ra nhiều máy theo khoá, và chọn khoá sao cho tải đều.', bai: { database: ['P02'] }, doc: [['MongoDB: Sharding', 'https://www.mongodb.com/docs/manual/sharding/']] },
  'hang-doi': { ten: 'Hàng đợi tin nhắn', moTa: 'Việc chậm xếp hàng để làm sau, người dùng không phải chờ.', doc: [['RabbitMQ: Tutorials', 'https://www.rabbitmq.com/tutorials']] },
  'phan-tan': { ten: 'Hệ phân tán', moTa: 'Máy có thể chết, mạng có thể đứt: nhất quán, bầu lãnh đạo và đồng thuận.', bai: { database: ['P01', 'P07'] }, doc: [['Patterns of distributed systems', 'https://martinfowler.com/articles/patterns-of-distributed-systems/']] },
  'giao-dich-pt': { ten: 'Giao dịch phân tán', moTa: 'Giữ đúng khi một thao tác trải trên nhiều máy, ví dụ cam kết hai pha.', bai: { database: ['P06'] }, doc: [['PostgreSQL: PREPARE TRANSACTION', `${PG}sql-prepare-transaction.html`]] },

  'chay-that': { ten: 'Đưa lên chạy thật', moTa: 'Đóng gói, triển khai tự động và theo dõi để sản phẩm sống được ngoài máy của bạn.', doc: [['The Twelve-Factor App', 'https://12factor.net/']] },
  docker: { ten: 'Docker', moTa: 'Đóng ứng dụng cùng môi trường của nó để chạy giống nhau ở mọi máy.', doc: [['Docker: Get started', 'https://docs.docker.com/learn/']] },
  'ci-cd': { ten: 'CI/CD', moTa: 'Mỗi lần đẩy mã là máy tự kiểm, dựng và đưa lên.', doc: [['GitHub Actions: Understand', 'https://docs.github.com/en/actions/get-started/understand-github-actions']] },
  'giam-sat': { ten: 'Giám sát', moTa: 'Số đo và cảnh báo để biết sản phẩm hỏng trước khi người dùng báo.', doc: [['Prometheus: Overview', 'https://prometheus.io/docs/introduction/overview/']] },
  'dam-may': { ten: 'Dịch vụ đám mây', moTa: 'Thuê máy, cơ sở dữ liệu và lưu trữ thay vì tự dựng.', doc: [['AWS: Getting started', 'https://aws.amazon.com/getting-started/']] },
};

/** Bản đồ: toạ độ xếp tay, đường chính đi qua các trạm theo đúng thứ tự khai. */
export const BAN_DO: BanDo = taoBanDo(MUC, (b) => {
  b.tram('internet', 590, 292).quat('phai', 850, 292, 270, [['internet-hoat-dong', 'nen'], ['http', 'nen'], ['dns', 'nen'], ['may-chu-web', 'tuy'], ['trinh-duyet', 'tuy']]);
  const nn = b.tram('ngon-ngu', 590, 488);
  nn.khung('Chọn một ngôn ngữ', 34, 392, 370, [['python', 'nen'], ['java', 'khac'], ['go', 'khac'], ['javascript', 'khac'], ['csharp', 'khac'], ['php', 'khac']]);
  b.chu('Đi sâu Python', 985, 410);
  nn.quat('phai', 850, 530, 270, [['cu-phap', 'nen'], ['ham-ngoai-le', 'nen'], ['oop', 'nen'], ['module', 'nen']]);
  const pb = b.tram('phien-ban', 590, 704), luu = b.tram('noi-luu-ma', 590, 778);
  pb.quat('trai', 160, 688, 210, [['git', 'nen']]);
  luu.quat('trai', 160, 792, 210, [['github', 'nen'], ['gitlab', 'khac']]);
  pb.quat('phai', 850, 740, 270, [['linux', 'nen'], ['debugger', 'nen'], ['regex', 'tuy']]);
  b.moc('Mốc 1 · viết và quản lý được chương trình nhỏ', 590, 892);
  const csdl = b.tram('csdl', 372, 1052, 260);
  csdl.quat('trai', 30, 1052, 170, [['postgresql', 'nen'], ['mysql', 'khac'], ['sqlite', 'tuy']]);
  csdl.khung('SQL cần nắm', 638, 956, 506, [['select', 'nen'], ['join', 'nen'], ['gom-nhom', 'nen'], ['thiet-ke', 'nen'], ['giao-dich', 'nen'], ['chi-muc', 'nen']]);
  const api = b.tram('api', 800, 1262, 220);
  api.khung('Kiểu API', 70, 1186, 420, [['rest', 'nen'], ['json', 'nen'], ['graphql', 'khac'], ['grpc', 'tuy']]);
  api.quat('phai', 962, 1262, 180, [['phien', 'nen'], ['jwt', 'nen'], ['oauth', 'tuy']]);
  const dem = b.tram('cache', 590, 1436);
  dem.quat('trai', 160, 1436, 210, [['dem-http', 'nen']]);
  dem.quat('phai', 850, 1436, 230, [['redis', 'nen'], ['memcached', 'khac']]);
  b.moc('Mốc 2 · dựng được API có đăng nhập và dữ liệu', 590, 1544);
  b.tram('an-toan', 372, 1700, 240).khung('Phải biết', 638, 1612, 506, [['tls', 'nen'], ['cors', 'nen'], ['bam-mat-khau', 'nen'], ['sql-injection', 'nen'], ['owasp', 'nen'], ['phan-quyen', 'nen']]);
  const kt = b.tram('kiem-thu', 800, 1884, 220);
  kt.quat('trai', 210, 1884, 240, [['don-vi', 'nen'], ['tich-hop', 'nen'], ['gia-lap', 'tuy']]);
  kt.quat('phai', 962, 1884, 180, [['nhat-ky', 'nen']]);
  const mr = b.tram('mo-rong', 590, 2078);
  mr.quat('trai', 110, 2078, 260, [['nosql', 'nen'], ['nhan-ban', 'nen'], ['phan-manh', 'nen']]);
  mr.quat('phai', 850, 2078, 260, [['hang-doi', 'tuy'], ['phan-tan', 'tuy'], ['giao-dich-pt', 'tuy']]);
  b.tram('chay-that', 372, 2282, 260).khung('Vận hành', 638, 2204, 506, [['docker', 'nen'], ['ci-cd', 'nen'], ['giam-sat', 'nen'], ['dam-may', 'tuy']]);
  b.moc('Đích · sẵn sàng thực tập Backend', 590, 2440, 420);
});
