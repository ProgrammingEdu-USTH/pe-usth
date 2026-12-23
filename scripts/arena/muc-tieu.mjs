// ĐỀ NÀO GẦN VỚI MỤC TIÊU NÀO. Khi người chơi đã đủ bài cho hai, ba đề của CÙNG một bài, câu "bạn học để làm gì" trong khảo sát quyết
// định đề nào mời trước. Nó không bao giờ đưa ra đề của bài chưa học và không đứng trước một lần làm sai (chon-de.js).
//
// Mỗi dòng: mã đề -> { mục tiêu: [mã bài về sau, câu nói phép tính của đề gặp lại ở bài đó ra sao] }. Chỉ ghi khi phép tính của đề
// THẬT SỰ có mặt trong bài kia; không tìm được thì bỏ trống và thứ tự như cũ. dung.mjs kiểm mã bài có thật;
// arena-luyen.test.mjs kiểm bài đó nằm trong lộ trình của đúng mục tiêu ấy.
export const MUC_TIEU_DE = {
  'PY01-phi-giao': {
    ai: ['ML04', 'số ly nhân giá rồi cộng một số cố định là cùng dạng với công thức đường thẳng của hồi quy tuyến tính'],
    database: ['S04', 'nhân số ly với giá trên từng đơn là việc của một cột tính trong SELECT'],
  },
  'PY04-cong-gia': { 'du-lieu': ['PD07', 'giá đọc từ tệp hay ở dạng chuỗi, phải đổi sang số rồi mới cộng được'] },
  'PY05-tron-gio': { 'du-lieu': ['PD21', 'đổi phút ra giờ là phép tính hay dùng với cột thời gian'] },
  'PY05-giam-gia': { database: ['S04', 'tính tiền từ ba cột của cùng một dòng là một biểu thức trong SELECT'] },
  'PY06-khop-mat-khau': { database: ['S04', 'so hai giá trị có bằng nhau không là điều kiện của WHERE'] },
  'PY08-email': { 'du-lieu': ['PD09', 'bỏ dấu cách thừa và đưa về chữ thường là bước làm sạch một cột chữ'] },
  'PY09-gia-ve': { 'du-lieu': ['PD26', 'xếp tuổi vào từng khoảng là phép chia khoảng trên một cột số'] },
  'PY09-qua-mon': { ai: ['ML26', 'hỏi lần lượt điểm rồi số buổi vắng giống cách một cây quyết định chia nhánh'] },
  'PY09-tu-lanh': { database: ['S04', 'lọc số nằm giữa hai mốc, tính cả hai đầu, là việc của BETWEEN'] },
  'PY10-cao-nhat': {
    'du-lieu': ['PD11', 'sắp xếp rồi nhìn đầu hàng là cách xem nhanh giá trị lớn nhất'],
    database: ['S06', 'sắp xếp rồi lấy một dòng đầu là ORDER BY kèm LIMIT'],
  },
  'PY11-hoa-don': { database: ['M01', 'mỗi dòng của một bảng được định nghĩa là một tuple'] },
  'PY12-gia-mon': { 'du-lieu': ['PD25', 'tra giá theo tên món là phép map trên một cột'] },
  'PY12-nhap-kho': { database: ['S12', 'có rồi thì cộng thêm, chưa có thì thêm mới là hai lệnh UPDATE và INSERT'] },
  'PY13-vang-mat': { database: ['S11', 'tìm người có ở danh sách này mà không có ở danh sách kia là NOT EXISTS'] },
  'PY13-khach-khac-nhau': { 'du-lieu': ['PD10', 'đếm khách không tính trùng là việc xử lý dòng trùng'] },
  'PY14-tong-don': { ai: ['ML19', 'nhân từng cặp rồi cộng lại là phép một nơ-ron làm với trọng số và đầu vào'] },
  'PY14-lan-tang': { 'du-lieu': ['PD24', 'so mỗi ngày với ngày liền trước là phép so sánh kỳ trước'] },
  'PY14-di-tre': { database: ['S07', 'đếm số dòng thỏa một điều kiện là COUNT'] },
  'PY15-heo-dat': { ai: ['ML05', 'lặp từng bước nhỏ rồi dừng khi đủ là cách Gradient Descent chạy'] },
  'PY16-chenh-lech': { ai: ['ML03', 'lớn nhất trừ nhỏ nhất chính là mẫu số của phép chuẩn hóa Min–Max'] },
  'PY16-trung-binh': { 'du-lieu': ['NP16', 'tính trung bình sau khi bỏ số lạc lõng là một phép thống kê'] },
  'PY18-tong-o': { 'du-lieu': ['PD07', 'gặp ô không đổi được sang số là chuyện thường ngày khi đọc một cột'] },
  'PY18-doc-so-ly': { database: ['S03', 'chỉ nhận số từ 1 tới 20 là một ràng buộc CHECK'] },
};
