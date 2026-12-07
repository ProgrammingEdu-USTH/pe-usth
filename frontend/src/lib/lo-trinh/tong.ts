/**
 * BẢN ĐỒ TOÀN KHOÁ — nút, cạnh phụ thuộc và cách tính tiến độ.
 *
 * Mỗi nút là MỘT HOẶC VÀI HỌC PHẦN (module) của bốn khoá đang có bài. Cạnh nối hai nút là quan hệ "học
 * trước": `can` (cần trước) vẽ nét liền, `nen` (nên biết trước) vẽ nét chấm.
 *
 * Cạnh KHÔNG tự đặt. Với Python, Database và Database nâng cao, cạnh được suy ra từ chính nội dung bài:
 *  · Python: trường `before[]` của từng bài trong scripts/pe-da/source/course.json;
 *  · Database và nâng cao: dòng "Điều kiện trước:" / "Đã học:" ở đầu mỗi bài trong scripts/pe-doc/source;
 *  · Machine Learning: `prereq` của từng bài trong studio-lessons.json.
 * `e2e/unit/lo-trinh-tong.test.mjs` đọc lại các nguồn đó: bản đồ chỉ được bỏ cạnh thừa (đã có đường đi
 * khác), không được đảo thứ tự hay làm mất một quan hệ. Cạnh nối khoá và vài cạnh ngoài dữ liệu nằm ở
 * `NGOAI_DU_LIEU` kèm lý do. Hai quan hệ ngược chiều của bài ôn tập nằm ở `BO_QUA`.
 *
 * Vị trí `(lan, hang)` là lưới xếp tay: `lan` là làn dọc (số lẻ .5 là giữa hai làn), `hang` là hàng. Cha luôn ở
 * hàng trên con, nên đồ thị chắc chắn không có vòng; hình học nằm ở do-thi.ts.
 *
 * `id` là khoá dùng trong liên kết `/lo-trinh#<id>` (Quán Mây trỏ vào đây) — đừng đổi khi chỉ sửa chữ.
 */
export type KhoaTong = 'python_advanced' | 'database' | 'database_advanced' | 'machine_learning';

export type NutTong = {
  id: string;
  ten: string;
  moTa: string;
  khoa: KhoaTong;
  /** Số thứ tự học phần (1-based) trong khoá mà nút này gom. */
  phan: readonly number[];
  /** "Học xong bạn làm được". */
  ketQua: readonly string[];
  /** Cần học trước (nét liền). */
  can: readonly string[];
  /** Nên biết trước (nét chấm). */
  nen?: readonly string[];
  lan: number;
  hang: number;
  /** Điểm vào: người mới bắt đầu từ đây. */
  vao?: true;
  /** Nút chốt của khoá: dự án tổng hợp. */
  duAn?: true;
  /** Bài thực hành theo ngữ cảnh gắn với nút này. */
  thucHanh?: ReadonlyArray<{ ten: string; href: string }>;
};

export type SapCo = { id: string; ten: string; lan: number; hang: number };

export const TEN_KHOA: Record<KhoaTong, string> = {
  python_advanced: 'Python',
  database: 'Database',
  database_advanced: 'Database nâng cao',
  machine_learning: 'Machine Learning',
};

const QM = '/quan-may';
const LAB = '/lab-sql/ad01.html';

export const NUT: readonly NutTong[] = [
  // ───────────── Python (làn 0–1) ─────────────
  {
    id: 'py-nen', ten: 'Python nền tảng', khoa: 'python_advanced', phan: [1], can: [], lan: 0.5, hang: 0, vao: true,
    moTa: 'Chạy chương trình đầu tiên, biến, chuỗi, list, set, hàm: nền cho mọi nhánh còn lại.',
    ketQua: ['Viết và chạy được một chương trình Python nhỏ', 'Dùng đúng kiểu dữ liệu, vòng lặp và hàm', 'Đọc được thông báo lỗi và sửa'],
  },
  {
    id: 'py-numpy', ten: 'NumPy', khoa: 'python_advanced', phan: [2], can: ['py-nen'], lan: 0.5, hang: 1,
    moTa: 'Từ một dãy số đến bảng số: tạo array, lấy ô hàng cột, so sánh, xử lý dữ liệu thiếu và đọc CSV.',
    ketQua: ['Tạo và cắt lát array', 'Tính toán trên cả cột thay vì vòng lặp', 'Xử lý NaN và đọc bảng số từ CSV'],
  },
  {
    id: 'py-pandas', ten: 'pandas: bảng dữ liệu', khoa: 'python_advanced', phan: [3], can: ['py-numpy'], lan: 0.5, hang: 2,
    moTa: 'Series và DataFrame: lọc, sắp xếp, gom nhóm, nối nhiều bảng, đọc ngày giờ, đến một bài phân tích trọn vẹn.',
    ketQua: ['Lọc, sắp xếp, gom nhóm một bảng', 'Nối đơn hàng với bảng món bằng merge', 'Đi từ câu hỏi đến bảng kết quả (EDA)'],
  },
  {
    id: 'py-truc-quan', ten: 'Trực quan hoá', khoa: 'python_advanced', phan: [4], can: ['py-pandas'], lan: 0, hang: 3,
    moTa: 'Chọn đúng loại biểu đồ cho câu hỏi, vẽ bằng Matplotlib, seaborn, Plotly và dựng một dashboard nhỏ.',
    ketQua: ['Chọn đúng biểu đồ cho từng câu hỏi', 'Vẽ histogram, biểu đồ cột, đường bằng Matplotlib và seaborn', 'Dựng báo cáo tương tác bằng Plotly'],
  },
  {
    id: 'py-ung-dung', ten: 'Python ứng dụng, OOP', khoa: 'python_advanced', phan: [5], can: ['py-nen'], nen: ['py-pandas'], lan: 1, hang: 3,
    moTa: 'Ngày giờ, class và object, interface, ghi đọc tệp, pickle và JSON: viết chương trình lưu được trạng thái.',
    ketQua: ['Thiết kế class và object cho một bài toán nhỏ', 'Đọc, ghi tệp và khôi phục trạng thái', 'Quản lý món, nguyên liệu bằng collection'],
  },
  {
    id: 'py-he-dieu-hanh', ten: 'Hệ điều hành, đa luồng', khoa: 'python_advanced', phan: [6, 7], can: ['py-ung-dung'], lan: 1, hang: 4,
    moTa: 'Tiến trình, bộ lập lịch (FCFS, SJF, Round Robin), thread, khoá và hàng đợi, rồi multiprocessing và shell.',
    ketQua: ['Mô phỏng một bộ lập lịch CPU', 'Chạy lệnh và tách output bằng subprocess', 'Dùng thread, Lock và Queue đúng chỗ'],
    thucHanh: [{ ten: 'Quán Mây tập 2: xếp đơn giờ cao điểm (lập lịch CPU)', href: `${QM}#ep2` }],
  },
  {
    id: 'py-tkinter', ten: 'Tkinter: giao diện', khoa: 'python_advanced', phan: [8], can: ['py-he-dieu-hanh'], lan: 1, hang: 5,
    moTa: 'Từ form nhỏ đến màn hình nhận đơn: Frame, Label, Entry, bố cục và vòng lặp sự kiện.',
    ketQua: ['Dựng form có nhiều loại widget', 'Bố trí giao diện bằng grid, pack, place', 'Giữ giao diện không bị đứng khi chạy tác vụ nền'],
  },
  {
    id: 'py-on-tap', ten: 'Ôn tập và mở rộng', khoa: 'python_advanced', phan: [9, 10], can: ['py-truc-quan', 'py-he-dieu-hanh'], lan: 0, hang: 5,
    moTa: 'Ôn các chi tiết trong slide (GIL, bytecode, Notebook) và mở rộng NumPy, trực quan hoá cho phân tích.',
    ketQua: ['Chọn đúng kiểu đồng thời cho từng việc', 'Nhân ma trận, mô phỏng lấy mẫu bằng NumPy', 'Đọc và chỉnh biểu đồ ở mức API'],
  },
  {
    id: 'py-thuc-hanh', ten: 'Thực hành số liệu thật', khoa: 'python_advanced', phan: [11], can: ['py-on-tap'], lan: 0.5, hang: 6, duAn: true,
    moTa: 'Nhận bảng bán hàng của một quán khác và làm trọn một báo cáo: doanh thu, giờ cao điểm, đối chiếu tổng.',
    ketQua: ['Làm sạch và đối chiếu số liệu lạ', 'Lập báo cáo theo món, giờ và tháng', 'Tự kiểm tra tổng các nhóm bằng tổng cả bảng'],
  },

  // ───────────── Machine Learning (làn 2–3) ─────────────
  {
    id: 'ml-co-so', ten: 'Cơ sở toán và dữ liệu', khoa: 'machine_learning', phan: [1], can: ['py-numpy'], lan: 2, hang: 2,
    moTa: 'Dữ liệu là bảng và vector, thống kê mô tả, ma trận hiệp phương sai, chuẩn hoá và tránh rò rỉ dữ liệu.',
    ketQua: ['Biểu diễn dữ liệu dạng ma trận', 'Tính thống kê mô tả và hiệp phương sai', 'Chuẩn hoá mà không làm rò dữ liệu kiểm tra'],
  },
  {
    id: 'ml-hoi-quy', ten: 'Hồi quy tuyến tính', khoa: 'machine_learning', phan: [2], can: ['ml-co-so'], lan: 2, hang: 3,
    moTa: 'Hàm mất mát bình phương, Gradient Descent, hồi quy đa biến và nguy cơ quá khớp.',
    ketQua: ['Tự cài hồi quy bằng NumPy', 'Cập nhật tham số bằng Gradient Descent', 'Nhận ra quá khớp khi thêm đặc trưng đa thức'],
    thucHanh: [{ ten: 'Từ phương trình đến hồi quy (điện năng phòng máy)', href: '/static/courses/machine_learning/interactive/phuong-trinh-den-hoi-quy.html' }],
  },
  {
    id: 'ml-phan-loai', ten: 'Phân loại', khoa: 'machine_learning', phan: [3], can: ['ml-hoi-quy'], lan: 2, hang: 4,
    moTa: 'Sigmoid, hồi quy logistic, cross-entropy, phương pháp Newton và k-NN.',
    ketQua: ['Tính xác suất và ranh giới quyết định', 'Huấn luyện hồi quy logistic', 'Phân loại bằng k-NN từ khoảng cách'],
  },
  {
    id: 'ml-danh-gia', ten: 'Đánh giá mô hình', khoa: 'machine_learning', phan: [4], can: ['ml-phan-loai'], lan: 2, hang: 5,
    moTa: 'Chia train, validation, test; K-fold; confusion matrix, ngưỡng, TPR và FPR; chẩn đoán thiếu và quá khớp.',
    ketQua: ['Chia dữ liệu và kiểm tra chéo đúng vai trò', 'Đọc confusion matrix và chọn ngưỡng theo chi phí lỗi', 'Chẩn đoán underfitting và overfitting'],
    thucHanh: [{ ten: 'Quán Mây tập 9: báo động nửa đêm (ngưỡng, dương tính giả)', href: `${QM}#ep9` }],
  },
  {
    id: 'ml-no-ron', ten: 'Mạng nơ-ron', khoa: 'machine_learning', phan: [5], can: ['ml-phan-loai'], lan: 3, hang: 5,
    moTa: 'Perceptron, hàm kích hoạt, lan truyền tiến và lan truyền ngược bằng quy tắc chuỗi.',
    ketQua: ['Dựng perceptron cho một cổng logic', 'Tính lan truyền tiến với shape nhất quán', 'Tính gradient trọng số bằng quy tắc chuỗi'],
  },
  {
    id: 'ml-cay', ten: 'Cây và ensemble', khoa: 'machine_learning', phan: [6], can: ['ml-danh-gia'], lan: 2.5, hang: 6, duAn: true,
    moTa: 'K-Means, PCA, cây quyết định, Bagging và Random Forest, rồi tổng hợp các phương pháp trong một bài.',
    ketQua: ['Chạy một vòng K-Means và theo dõi SSE', 'Giảm chiều bằng PCA', 'Giải thích vì sao Random Forest giảm phương sai'],
  },

  // ───────────── Database (làn 4–6) ─────────────
  {
    id: 'db-bat-dau', ten: 'Bắt đầu với dữ liệu', khoa: 'database', phan: [1, 2], can: [], lan: 5, hang: 0, vao: true,
    moTa: 'Cách học khoá này, cài MySQL, và toán nền: tập hợp, quan hệ, hàm, đồ thị.',
    ketQua: ['Chạy được MySQL và đọc bảng kết quả', 'Dùng tập hợp, tuple và quan hệ để mô tả dữ liệu'],
  },
  {
    id: 'db-quan-he', ten: 'Mô hình quan hệ', khoa: 'database', phan: [3], can: ['db-bat-dau'], lan: 4, hang: 1,
    moTa: 'Database và DBMS, schema, khoá, đại số quan hệ: chọn, chiếu, join.',
    ketQua: ['Phân biệt schema và instance, nhận ra khoá', 'Viết biểu thức đại số quan hệ'],
  },
  {
    id: 'db-sql', ten: 'SQL', khoa: 'database', phan: [4], can: ['db-quan-he'], lan: 4, hang: 2,
    moTa: 'Từ SELECT đến báo cáo nhiều bảng: lọc, NULL, nhóm, JOIN, truy vấn con, view, window function.',
    ketQua: ['Viết truy vấn lọc, nhóm và nối nhiều bảng', 'Hiểu NULL và OUTER JOIN', 'Dùng view và window function'],
    thucHanh: [{ ten: 'Quán Mây tập 3: két hụt tiền (SELECT, WHERE, GROUP BY)', href: `${QM}#ep3` }],
  },
  {
    id: 'db-thiet-ke', ten: 'Thiết kế, chuẩn hoá', khoa: 'database', phan: [5], can: ['db-sql'], lan: 4, hang: 3,
    moTa: 'Từ yêu cầu nghiệp vụ đến ERD, ánh xạ sang bảng và chuẩn hoá 1NF đến 5NF.',
    ketQua: ['Vẽ ERD từ yêu cầu nghiệp vụ', 'Chuẩn hoá một bảng đến 3NF', 'Nhận ra bất thường khi cập nhật'],
  },
  {
    id: 'db-ung-dung', ten: 'Ứng dụng và an toàn', khoa: 'database', phan: [6], can: ['db-thiet-ke'], lan: 4, hang: 4,
    moTa: 'JSON, dữ liệu không gian, dịch vụ web, và an toàn: SQL injection, quyền, mã hoá.',
    ketQua: ['Chống SQL injection bằng truy vấn tham số', 'Phân quyền cho người dùng', 'Đặt database đúng chỗ trong kiến trúc ứng dụng'],
    thucHanh: [{ ten: 'Quán Mây tập 8: hộp góp ý (SQL injection)', href: `${QM}#ep8` }],
  },
  {
    id: 'db-phan-tich', ten: 'Dữ liệu lớn', khoa: 'database', phan: [7], can: ['db-thiet-ke'], lan: 5, hang: 4,
    moTa: 'Big Data và MapReduce, dữ liệu dòng, kho dữ liệu (star schema, OLAP) và khai phá dữ liệu.',
    ketQua: ['Dựng star schema cho một kho dữ liệu nhỏ', 'Đọc kết quả OLAP', 'Đánh giá một mô hình khai phá dữ liệu'],
  },
  {
    id: 'db-luu-tru', ten: 'Chỉ mục và truy vấn', khoa: 'database', phan: [8, 9], can: ['db-bat-dau'], nen: ['db-quan-he'], lan: 6, hang: 2,
    moTa: 'Cách dữ liệu nằm trên đĩa, các loại chỉ mục (B+ tree, hash), và cách hệ quản trị chọn kế hoạch thực thi.',
    ketQua: ['Giải thích vì sao chỉ mục làm truy vấn nhanh', 'Đọc kế hoạch thực thi bằng EXPLAIN', 'Ước lượng chi phí của một phép join'],
    thucHanh: [{ ten: 'Quán Mây tập 7: một đơn trong 100 000 (chỉ mục, tìm nhị phân)', href: `${QM}#ep7` }],
  },
  {
    id: 'db-giao-dich', ten: 'Giao dịch', khoa: 'database', phan: [10], can: ['db-luu-tru'], lan: 6, hang: 3,
    moTa: 'ACID, lịch chạy, mức cô lập, khoá, MVCC và khôi phục sau sự cố.',
    ketQua: ['Chọn mức cô lập cho một nghiệp vụ', 'Giải thích deadlock và cách tránh', 'Hiểu snapshot isolation và giới hạn của nó'],
  },
  {
    id: 'db-phan-tan', ten: 'Hệ phân tán', khoa: 'database', phan: [11], can: ['db-ung-dung', 'db-phan-tich', 'db-giao-dich'], lan: 6, hang: 5,
    moTa: 'Cơ sở dữ liệu song song và phân tán, kho khoá-giá trị, sao chép, nhất quán và đồng thuận.',
    ketQua: ['So sánh song song, phân tán và đám mây', 'Giải thích sao chép và nhất quán', 'Nêu đúng đánh đổi của đồng thuận'],
  },
  {
    id: 'db-mo-rong', ten: 'Mô hình mở rộng', khoa: 'database', phan: [12], can: ['db-phan-tan'], lan: 5, hang: 6,
    moTa: 'Phép tính quan hệ, thiết kế nâng cao (join dependency), XML và đối chiếu với PostgreSQL.',
    ketQua: ['Diễn đạt truy vấn bằng phép tính quan hệ', 'Truy vấn XML bằng XPath', 'Đối chiếu MySQL với PostgreSQL'],
  },
  {
    id: 'db-du-an', ten: 'Dự án CSDL', khoa: 'database', phan: [13], can: ['db-mo-rong'], lan: 5, hang: 7, duAn: true,
    moTa: 'Bốn dự án: dựng schema và bảo vệ ràng buộc, báo cáo trên Northwind, ứng dụng và phân tích, hệ thống hoàn chỉnh.',
    ketQua: ['Dựng schema và bảo vệ ràng buộc', 'Viết báo cáo nhiều bảng', 'Đo hiệu năng và xử lý lỗi của cả hệ thống'],
  },

  // ───────────── Database nâng cao (làn 4–6, dưới Database) ─────────────
  {
    id: 'adb-lap-luan', ten: 'Lập luận về truy vấn', khoa: 'database_advanced', phan: [1], can: [], nen: ['db-du-an'], lan: 4, hang: 8.7,
    moTa: 'Hợp đồng kết quả và tính đúng của SQL, phép tính quan hệ, SQL nhiều tầng, đệ quy và Datalog.',
    ketQua: ['Tìm ra vì sao một tổng đúng lại đến từ truy vấn sai (grain)', 'Viết CTE đệ quy và window function', 'Diễn đạt truy vấn bằng Datalog'],
    thucHanh: [{ ten: 'Phòng thực hành SQL AD01: một báo cáo đếm hai lần', href: LAB }],
  },
  {
    id: 'adb-thiet-ke', ten: 'Thiết kế và chứng minh', khoa: 'database_advanced', phan: [2], can: [], nen: ['db-du-an'], lan: 5, hang: 8.7,
    moTa: 'Armstrong, closure, phân rã BCNF không mất mát, MVD và 4NF, ER và dữ liệu theo thời gian.',
    ketQua: ['Chứng minh một phân rã không mất thông tin', 'Chạy thuật toán BCNF và 4NF', 'Kiểm chứng ánh xạ ER sang bảng'],
  },
  {
    id: 'adb-storage', ten: 'Storage và indexes', khoa: 'database_advanced', phan: [5], can: [], nen: ['db-du-an'], lan: 6, hang: 8.7,
    moTa: 'RAID và mô hình lỗi, columnstore, hash động, chỉ mục thưa, dày và nhiều tầng.',
    ketQua: ['Tính chi phí I/O của một cách lưu', 'So sánh các loại chỉ mục', 'Giải thích columnstore và nén'],
  },
  {
    id: 'adb-ung-dung', ten: 'Ứng dụng và mở rộng', khoa: 'database_advanced', phan: [3, 4], can: ['adb-lap-luan'], lan: 4, hang: 9.7,
    moTa: 'Ranh giới giao dịch và thử lại từ ứng dụng, JSON và RDF, không gian, tìm kiếm từ khoá, MapReduce, đồ thị.',
    ketQua: ['Đặt ranh giới giao dịch và thử lại đúng', 'Truy vấn dữ liệu bán cấu trúc', 'Bảo trì bảng tổng hợp bằng delta'],
  },
  {
    id: 'adb-giao-dich', ten: 'Giao dịch, phục hồi', khoa: 'database_advanced', phan: [7], can: ['adb-storage'], lan: 6, hang: 9.7,
    moTa: 'Khả tuần tự hoá, deadlock, MVCC và write skew, ARIES và giao dịch dài.',
    ketQua: ['Kiểm tra một lịch có khả tuần tự không', 'Phát hiện write skew', 'Theo dõi ARIES qua một sự cố'],
  },
  {
    id: 'adb-query', ten: 'Tối ưu truy vấn', khoa: 'database_advanced', phan: [6], can: ['adb-ung-dung', 'adb-storage'], lan: 5, hang: 10.7,
    moTa: 'Sắp xếp ngoài, iterator và pipeline, bộ tối ưu quy hoạch động, đường truy cập và decorrelation.',
    ketQua: ['Ước lượng chi phí chọn đường truy cập', 'Giải thích thứ tự join mà bộ tối ưu chọn', 'Khử tương quan một truy vấn con'],
  },
  {
    id: 'adb-phan-tan', ten: 'Phân tán và vận hành', khoa: 'database_advanced', phan: [8, 9], can: ['adb-query', 'adb-giao-dich'], lan: 6, hang: 11.7,
    moTa: 'Truy vấn phân tán, bầu chọn leader, Paxos, khoá và snapshot toàn cục, tuning, benchmark và blockchain.',
    ketQua: ['Giải thích Paxos và máy trạng thái nhân bản', 'Lập kế hoạch truy vấn song song', 'Đo và tuning một workload'],
  },
  {
    id: 'adb-postgres', ten: 'PostgreSQL chuyên sâu', khoa: 'database_advanced', phan: [10], can: ['adb-query', 'adb-giao-dich'], lan: 4, hang: 11.7,
    moTa: 'Storage, planner và executor của PostgreSQL, kiểu dữ liệu, hàm, FDW và vòng đời bộ nhớ.',
    ketQua: ['Đọc đường đi của một truy vấn trong PostgreSQL', 'Viết một hàm và kiểu dữ liệu riêng', 'Hiểu memory context'],
  },
  {
    id: 'adb-du-an', ten: 'Dự án nâng cao', khoa: 'database_advanced', phan: [11, 12], can: ['adb-phan-tan', 'adb-postgres', 'adb-thiet-ke'], lan: 5, hang: 12.7, duAn: true,
    moTa: 'Thiết kế University và Company: chứng minh thiết kế, bảo vệ kết quả, cộng bài bổ sung theo bài giảng USTH.',
    ketQua: ['Chứng minh thiết kế trước khối lượng việc tấn công', 'Bảo vệ kết quả truy vấn', 'Ba bài thực hành USTH chạy trên web'],
  },
];

export const SAP_CO: readonly SapCo[] = [
  { id: 'web', ten: 'Web frontend', lan: 0, hang: 7.9 },
  { id: 'git', ten: 'Git và làm nhóm', lan: 1, hang: 7.9 },
  { id: 'thuat-toan', ten: 'Thuật toán', lan: 0.5, hang: 8.9 },
];

export const NUT_THEO_ID: Record<string, NutTong> = Object.fromEntries(NUT.map((n) => [n.id, n]));

/**
 * Cạnh KHÔNG suy ra được từ nội dung bài (bản đồ vẫn vẽ vì lý do dưới đây).
 * Mỗi cạnh: [từ, đến, lý do].
 */
export const NGOAI_DU_LIEU: ReadonlyArray<readonly [string, string, string]> = [
  ['py-nen', 'py-ung-dung', 'Python ứng dụng chỉ cần nền tảng; đường tắt này nói rõ có thể học ngay sau Python nền tảng, song song với NumPy.'],
  ['py-numpy', 'ml-co-so', 'Khoá Machine Learning viết bằng NumPy: cạnh nối khoá do nhóm đặt, bài ML không khai điều kiện trước ở khoá khác.'],
  ['db-mo-rong', 'db-du-an', 'Bốn bài dự án không khai điều kiện trước; đặt cuối khoá theo ý đồ của dự án tổng hợp.'],
  ['db-du-an', 'adb-lap-luan', 'Khoá nâng cao nối tiếp khoá Database: bài nâng cao khai "Đã học" bằng mã bài Database, không bằng cả khoá.'],
  ['db-du-an', 'adb-thiet-ke', 'Như trên.'],
  ['db-du-an', 'adb-storage', 'Như trên.'],
];

/** Quan hệ có trong bài nhưng đi NGƯỢC thứ tự học phần, nên bản đồ không vẽ. [từ, đến, lý do]. */
export const BO_QUA: ReadonlyArray<readonly [string, string, string]> = [
  ['py-on-tap', 'py-truc-quan', 'EX08 (học phần ôn tập) đứng trước VZ28, VZ29: bài ôn tập chen vào giữa học phần trực quan hoá.'],
  ['py-on-tap', 'py-he-dieu-hanh', 'Một bài ở phần Multiprocessing dùng bài ôn tập EX; hai phần cùng nhóm lập lịch nên chỉ vẽ chiều xuôi.'],
];

// ─────────────────────────── bài của từng nút, tiến độ, gợi ý ───────────────────────────

export type BaiNut = { khoa: KhoaTong; no: number; code: string; ten: string; href: string };
export type GiaoTrinhTong = Record<KhoaTong, { module: Array<Array<{ code: string; no: number; ten: string }>> }>;

/** Bài của nút theo đúng thứ tự trong khoá. Học phần không có trong giáo trình thì ném lỗi lúc dựng. */
export function baiCuaNut(nut: NutTong, giaoTrinh: GiaoTrinhTong): BaiNut[] {
  const mods = giaoTrinh[nut.khoa].module;
  return nut.phan.flatMap((p) => {
    const m = mods[p - 1];
    if (!m) throw new Error(`bản đồ toàn khoá: nút "${nut.id}" trỏ học phần ${p} không có trong ${nut.khoa}`);
    return m.map((b) => ({ khoa: nut.khoa, no: b.no, code: b.code, ten: b.ten, href: `/lesson/${nut.khoa}?lesson=${b.no - 1}` }));
  });
}

/** Khoá Python ghi mỗi bài dạng "PY01 · Tên bài"; số bài chạy suốt khoá, học phần là từng nhóm bài. */
export function hocPhanPython(modules: ReadonlyArray<{ lessons: readonly string[] }>) {
  let no = 0;
  return modules.map((m) =>
    m.lessons.map((dong) => {
      const at = dong.indexOf(' · ');
      return { code: dong.slice(0, at).trim(), no: ++no, ten: dong.slice(at + 3).trim() };
    }),
  );
}

export type TienDoNut = {
  xong: number;
  tong: number;
  trangThai: 'chua' | 'dang' | 'xong';
  /** Đã đạt bài kiểm tra cuối phần ("đã vững"): coi như đã biết dù chưa học hết bài. */
  vung?: boolean;
};

/** Đếm theo bài đã học THẬT (không có nút tự đánh dấu): `daHoc` có dạng `khoa:số bài`. */
export function tienDoNut(bai: readonly BaiNut[], daHoc: ReadonlySet<string>): TienDoNut {
  const xong = bai.filter((b) => daHoc.has(`${b.khoa}:${b.no}`)).length;
  return { xong, tong: bai.length, trangThai: bai.length > 0 && xong === bai.length ? 'xong' : xong > 0 ? 'dang' : 'chua' };
}

/**
 * Nút gợi ý học tiếp: chưa xong (cũng chưa vững), và mọi nút "cần" đã xong hoặc đã vững. Nút không có "cần" nào (như Database nâng cao,
 * chỉ có "nên") dùng "nên" thay; điểm vào không điều kiện thì luôn đủ điều kiện.
 */
export function goiYHocTiep(tien: Readonly<Record<string, TienDoNut>>): Set<string> {
  const goiY = new Set<string>();
  /* "Đã biết" = học hết bài HOẶC đạt bài kiểm tra cuối phần (kiểm tra đầu vào để nhảy cóc). */
  const daBiet = (id: string) => tien[id]?.trangThai === 'xong' || tien[id]?.vung === true;
  for (const n of NUT) {
    if (daBiet(n.id)) continue;
    const dieuKien = n.can.length ? n.can : (n.nen ?? []);
    if (dieuKien.every(daBiet)) goiY.add(n.id);
  }
  return goiY;
}

/** Nút học song song với nút này: không phải tổ tiên cũng không phải hậu duệ, nhưng chung một nút cha. */
export function hocSongSong(id: string): string[] {
  const cha = (x: string) => [...(NUT_THEO_ID[x]?.can ?? []), ...(NUT_THEO_ID[x]?.nen ?? [])];
  const tienBoi = (x: string, thu = new Set<string>()): Set<string> => {
    for (const c of cha(x)) if (!thu.has(c)) { thu.add(c); tienBoi(c, thu); }
    return thu;
  };
  const toTien = tienBoi(id);
  const cung = new Set(cha(id));
  return NUT.filter((n) => n.id !== id && !toTien.has(n.id) && !tienBoi(n.id).has(id) && cha(n.id).some((c) => cung.has(c))).map((n) => n.id);
}

/** Nút nối tiếp trực tiếp (nút này là "cần" hay "nên" của chúng). */
export function moDuongToi(id: string): string[] {
  return NUT.filter((n) => n.can.includes(id) || (n.nen ?? []).includes(id)).map((n) => n.id);
}
