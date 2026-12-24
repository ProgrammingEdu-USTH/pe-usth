export type LoiGiaiThich = {
  ten: string;
  dong: number | null;
  cau: string;
};

export const BANG_LOI: Record<string, string> = {
  NameError:
    'Python chưa biết tên này: bạn chưa gán nó, gõ sai chính tả (chữ hoa chữ thường có phân biệt), hoặc dùng nó trước dòng gán.',
  TypeError:
    'Phép tính hoặc hàm nhận sai KIỂU dữ liệu — ví dụ cộng chuỗi với số, hoặc gọi hàm với sai số lượng đối số.',
  ValueError:
    'Giá trị có kiểu đúng nhưng nội dung không hợp lệ — ví dụ int("abc"), hoặc bỏ một giá trị không có trong danh sách.',
  KeyError:
    'Từ điển (hoặc bảng) không có khoá này: kiểm tra chính tả của khoá và xem khoá đã được thêm vào chưa.',
  IndexError:
    'Vị trí nằm ngoài danh sách: chỉ số bắt đầu từ 0, nên vị trí cuối cùng là len(...) - 1.',
  IndentationError:
    'Thụt lề sai: các dòng trong cùng một khối phải thụt đều nhau (thường 4 dấu cách), và dòng ngay sau dấu hai chấm phải thụt vào.',
  TabError:
    'Dấu tab và dấu cách bị trộn khi thụt lề: chỉ dùng một loại, nên dùng 4 dấu cách.',
  SyntaxError:
    'Câu lệnh viết sai cú pháp — thường là thiếu dấu ngoặc, dấu nháy hoặc dấu hai chấm. Xem dòng được báo và dòng ngay trước nó.',
  ZeroDivisionError: 'Có một phép chia cho 0: kiểm tra mẫu số trước khi chia.',
  AttributeError:
    'Đối tượng này không có thuộc tính hoặc phương thức đó: kiểm tra chính tả và xem nó đang là kiểu gì.',
  FileNotFoundError:
    'Không tìm thấy tệp: kiểm tra tên tệp (kể cả đuôi) và thư mục mà chương trình đang chạy.',
};

export function giaiThichLoi(error: string | undefined | null): LoiGiaiThich | null {
  if (!error) return null;
  const lines = error.split(/\r?\n/);
  let ten: string | null = null;
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = /^(?:[\w.]+\.)?([A-Z]\w*(?:Error|Exception))\b/.exec(lines[i].trim());
    if (m) {
      ten = m[1];
      break;
    }
  }
  if (!ten || !Object.prototype.hasOwnProperty.call(BANG_LOI, ten)) return null;
  const dongs = [...error.matchAll(/File "main\.py", line (\d+)/g)];
  const dong = dongs.length ? Number(dongs[dongs.length - 1][1]) : null;
  return { ten, dong, cau: BANG_LOI[ten] };
}
