// CÂU "ĐOÁN KẾT QUẢ": đọc một đoạn mã, chọn thứ nó in ra.
//
// Đáp án đúng và ba đáp án nhiễu đều do CHẠY mã mà có. Mỗi đáp án nhiễu là kết quả của một đoạn mã khác, tức một cách hiểu
// nhầm cụ thể: `nham` là [mã theo cách hiểu nhầm, câu nói cho người vừa chọn nó]. dung.mjs lấy thêm từ các phép đổi tự động
// khi `nham` chưa đủ ba. Câu nói bắt đầu bằng điều người chơi vừa nghĩ, rồi nói Python làm gì.
export const CAU = [
  { ma: 'q01-chu-hay-so', bai: 'PY01', code: 'cups = 8\nprint("cups")', nham: [
    ['print(8)', 'Chữ trong ngoặc kép được in y nguyên. Muốn in giá trị thì viết `print(cups)`.'],
    ['print("cups = 8")', '`print` chỉ in đúng thứ trong ngoặc, không kèm tên biến.'],
    ['print("cups 8")', 'Trong ngoặc chỉ có chữ "cups", không có con số nào.']] },
  { ma: 'q01-gan-lai', bai: 'PY01', code: 'a = 5\nb = a + 2\na = 10\nprint(b)', nham: [
    ['print(12)', '`b` đã được tính xong từ dòng 2. Đổi `a` sau đó không làm `b` tính lại.'],
    ['print(10)', '10 là giá trị mới của `a`. Dòng cuối in `b`.'],
    ['print(5)', '5 là giá trị đầu của `a`. `b` là 5 + 2.']] },
  { ma: 'q01-hai-bien', bai: 'PY01', code: 'gia = 20\nly = 3\nprint(gia * ly)', nham: [
    ['print(23)', '23 là khi cộng. Dấu `*` là phép nhân: 20 * 3.'],
    ['print("gia * ly")', 'Không có ngoặc kép nên Python tính `gia * ly`, không in chữ.'],
    ['print(20, 3)', 'Chỉ có một phép tính trong ngoặc, nên chỉ in một số.']] },
  { ma: 'q01-cap-nhat', bai: 'PY01', code: 'tien = 50\ntien = tien + 20\nprint(tien)', nham: [
    ['print(50)', '50 là giá trị cũ. Dòng 2 lấy nó cộng 20 rồi cất lại vào `tien`.'],
    ['print(20)', 'Dòng 2 cộng thêm 20 vào giá trị cũ, không thay bằng 20.'],
    ['print("tien + 20")', '`print(tien)` in giá trị đang cất trong `tien`, là một con số.']] },
  { ma: 'q01-chu-va-phep-tinh', bai: 'PY01', code: 'print("2 + 3", 2 + 3)', nham: [
    ['print(5, 5)', 'Vế đầu nằm trong ngoặc kép nên là chữ, không được tính.'],
    ['print("2 + 3", "2 + 3")', 'Vế sau không có ngoặc kép nên Python tính ra 5.'],
    ['print("2 + 3 =", 5)', '`print` không tự thêm dấu bằng.']] },
  { ma: 'q04-doi-kieu', bai: 'PY04', code: 'gia = "20"\nprint(type(int(gia)).__name__, type(gia).__name__)', nham: [
    ['print("int int")', '`int(gia)` tạo ra một số mới. Bản thân `gia` vẫn là chuỗi "20".'],
    ['print("str str")', '`int(gia)` là một số nguyên, nên vế đầu là int.'],
    ['print("20 20")', '`type(…).__name__` cho tên kiểu dữ liệu, không cho giá trị.']] },
  { ma: 'q04-gia-le', bai: 'PY04', code: 'gia = "2.5"\nprint(float(gia) * 4)', nham: [
    ['print("2.5" * 4)', 'Đó là khi nhân chuỗi. `float(gia)` đã đổi "2.5" thành số 2.5.'],
    ['print(10)', '`float()` cho số thực, nên in ra 10.0 chứ không phải 10.'],
    ['print(8.0)', '`float()` giữ nguyên phần .5: 2.5 nhân 4 là 10.']] },
  { ma: 'q04-nhan-chu', bai: 'PY04', code: 'gia = "15"\nprint(int(gia) * 2)', nham: [
    ['print("15" * 2)', '1515 là khi nhân chuỗi. `int(gia)` đã đổi "15" thành số 15.'],
    ['print(15)', 'Còn phép nhân 2 ở cuối dòng.'],
    ['print(17)', '`*` là nhân, không phải cộng.']] },
  { ma: 'q05-nhan-truoc', bai: 'PY05', code: 'print(2 + 3 * 4)', nham: [
    ['print((2 + 3) * 4)', '20 là khi cộng trước. Python nhân trước: 3 * 4 là 12, rồi cộng 2.'],
    ['print(2 * 3 + 4)', '10 là khi đổi chỗ hai dấu. Đọc lại: 2 cộng với 3 nhân 4.'],
    ['print(2 + 3 + 4)', '9 là khi cộng cả ba số. Dấu `*` là phép nhân.']] },
  { ma: 'q05-chia', bai: 'PY05', code: 'print(17 // 5, 17 % 5)', nham: [
    ['print(17 / 5, 17 % 5)', '`//` chỉ lấy phần nguyên, không có phần lẻ.'],
    ['print(17 % 5, 17 // 5)', 'Bị đổi chỗ: `//` đứng trước, `%` đứng sau.'],
    ['print(4, 2)', '`//` không làm tròn lên: 17 chia 5 được 3 lần, dư 2.']] },
  { ma: 'q05-chia-ra-thuc', bai: 'PY05', code: 'print(8 / 2)', nham: [
    ['print(8 // 2)', 'Dấu `/` luôn cho số thực, nên in ra 4.0 chứ không phải 4.'],
    ['print(8 % 2)', '0 là phần dư, tức `8 % 2`.'],
    ['print(8 - 2)', 'Dấu `/` là phép chia.']] },
  { ma: 'q05-cong-don', bai: 'PY05', code: 'n = 10\nn += 5\nn -= 3\nprint(n)', nham: [
    ['print(15)', 'Còn dòng `n -= 3` trừ tiếp 3.'],
    ['print(-3)', '`-= 3` là trừ bớt 3 khỏi giá trị cũ, không phải gán.'],
    ['print(7)', '7 là khi bỏ qua dòng `n += 5`.']] },
  { ma: 'q06-noi-chuoi', bai: 'PY06', code: 'print("3" + "3", 3 + 3)', nham: [
    ['print(6, 6)', '"3" là chuỗi, nên `+` nối thành "33". Chỉ vế sau mới cộng số.'],
    ['print("33", "33")', 'Vế sau không có nháy nên là hai số: 3 + 3 bằng 6.'],
    ['print("3 3", 6)', '`+` nối hai chuỗi liền nhau, không tự thêm dấu cách.']] },
  { ma: 'q06-lap-chu', bai: 'PY06', code: 's = "ha"\nprint(s * 3, len(s * 3))', nham: [
    ['print("ha ha ha", 8)', 'Nhân chuỗi là lặp lại liền nhau, không có dấu cách.'],
    ['print("hahaha", 3)', '`len()` đếm ký tự: "hahaha" có 6 ký tự.'],
    ['print("ha3", 3)', '`*` lặp lại chuỗi, không nối con số vào.']] },
  { ma: 'q06-len', bai: 'PY06', code: 'print(len("cà phê"))', nham: [
    ['print(5)', 'Dấu cách cũng là một ký tự nên cũng được đếm.'],
    ['print(2)', '`len()` đếm ký tự, không đếm từ.'],
    ['print(8)', 'Chữ có dấu như "à" vẫn là một ký tự.']] },
  { ma: 'q06-so-chu', bai: 'PY06', code: 'print("5" == 5)', nham: [
    ['print(5 == 5)', '"5" là chuỗi, 5 là số. Python coi hai thứ đó khác nhau.'],
    ['print(5)', '`==` là câu hỏi, kết quả là True hoặc False.'],
    ['print("5 == 5")', 'Biểu thức được tính trước, rồi mới in kết quả.']] },
  { ma: 'q07-dem-tu-0', bai: 'PY07', code: 'mon = "bánh"\nprint(mon[1])', nham: [
    ['print("b")', 'Python đếm từ 0, nên `mon[0]` mới là "b".'],
    ['print("n")', '"n" ở vị trí 2. Đếm từ 0: b, á, n, h.'],
    ['print("bá")', '`mon[1]` chỉ lấy một ký tự.']] },
  { ma: 'q07-cat', bai: 'PY07', code: 's = "python"\nprint(s[1:4])', nham: [
    ['print("python"[1:5])', 'Vị trí cuối không được lấy: `[1:4]` lấy 1, 2, 3.'],
    ['print("python"[0:4])', 'Đếm từ 0 nên vị trí 1 là "y".'],
    ['print("python"[0:3])', 'Đếm từ 0 nên vị trí 1 là "y", và lấy tới vị trí 3.']] },
  { ma: 'q07-am', bai: 'PY07', code: 's = "meo"\nprint(s[-1] + s[0])', nham: [
    ['print("mo")', 'Thứ tự bị ngược: `s[-1]` đứng trước.'],
    ['print("em")', '`s[-1]` là ký tự cuối, không phải ký tự thứ hai.'],
    ['print("mm")', '`s[-1]` là ký tự cuối, không phải ký tự đầu.']] },
  { ma: 'q08-khong-doi', bai: 'PY08', code: 'ten = "An"\nten.lower()\nprint(ten)', nham: [
    ['print("an")', '`lower()` tạo ra chuỗi mới. Chưa gán lại vào `ten` nên `ten` vẫn như cũ.'],
    ['print("AN")', 'Không dòng nào đổi sang chữ hoa.'],
    ['print("ten")', 'Không có ngoặc kép nên `ten` là biến, in ra giá trị của nó.']] },
  { ma: 'q08-fstring', bai: 'PY08', code: 'gia = 12.5\nprint(f"{gia:.2f} nghìn")', nham: [
    ['print("12.5 nghìn")', '`:.2f` luôn viết đủ hai chữ số sau dấu chấm.'],
    ['print("12 nghìn")', '`:.2f` giữ hai chữ số lẻ, không bỏ phần lẻ.'],
    ['print("gia nghìn")', 'Trong f-string, `{gia}` được thay bằng giá trị.']] },
  { ma: 'q08-split', bai: 'PY08', code: 's = "trà,bánh,nước"\nprint(s.split(",")[1])', nham: [
    ['print("trà")', 'List sau khi tách cũng đếm từ 0.'],
    ['print("nước")', '"nước" ở vị trí 2.'],
    ['print("trà,bánh")', '`[1]` chỉ lấy một phần đã tách.']] },
  { ma: 'q09-elif', bai: 'PY09', code: 'diem = 9\nif diem >= 5:\n    print("Đạt")\nelif diem >= 8:\n    print("Giỏi")', nham: [
    ['print("Giỏi")', '9 cũng thỏa `diem >= 5`. Khối đầu đã chạy thì `elif` không được xét nữa.'],
    ['print("Đạt")\nprint("Giỏi")', 'Trong một cụm if/elif, chỉ một khối được chạy.'],
    ['print("9")', 'Chỉ có hai dòng `print`, không dòng nào in điểm.']] },
  { ma: 'q09-moc', bai: 'PY09', code: 'n = 10\nif n > 10:\n    print("lớn")\nelse:\n    print("nhỏ")', nham: [
    ['print("lớn")', '10 không lớn hơn 10. Muốn tính cả 10 thì phải là `>=`.'],
    ['print("lớn")\nprint("nhỏ")', 'Chỉ một trong hai khối được chạy.'],
    ['print(10)', 'Không dòng nào in `n`.']] },
  { ma: 'q09-and-or', bai: 'PY09', code: 'mua = True\nco_o = False\nprint(mua and not co_o)', nham: [
    ['print(False)', '`not co_o` là True, nên cả hai vế đều đúng.'],
    ['print(None)', 'Biểu thức đúng/sai cho ra True hoặc False.'],
    ['print(True, False)', '`and` gộp hai vế thành một kết quả.']] },
  { ma: 'q10-append', bai: 'PY10', code: 'ds = [1, 2]\nds.append([3, 4])\nprint(ds)', nham: [
    ['print([1, 2, 3, 4])', '`append` thêm đúng một phần tử, ở đây là cả list [3, 4]. Muốn nối thì dùng `extend`.'],
    ['print([[3, 4], 1, 2])', '`append` thêm vào cuối, không phải đầu.'],
    ['print([1, 2])', '`append` sửa thẳng list `ds`.']] },
  { ma: 'q10-hai-ten', bai: 'PY10', code: 'a = [1, 2]\nb = a\nb.append(3)\nprint(a)', nham: [
    ['print([1, 2])', '`b = a` không tạo bản sao. Hai tên cùng trỏ vào một list.'],
    ['print([3])', '`append` thêm vào list cũ, không thay nó.'],
    ['print([1, 2, 3, 3])', 'Chỉ có một lần `append`.']] },
  { ma: 'q10-sort', bai: 'PY10', code: 'ds = [3, 1, 2]\nprint(ds.sort())', nham: [
    ['print([1, 2, 3])', '`sort()` xếp ngay trong `ds` và không trả về gì. Phải in `ds` ở dòng sau.'],
    ['print([3, 1, 2])', '`print` nhận thứ mà `sort()` trả về, và `sort()` không trả về list.'],
    ['print([3, 2, 1])', '`sort()` xếp tăng dần, và không trả về list.']] },
  { ma: 'q11-mot-phan-tu', bai: 'PY11', code: 'a = (5)\nb = (5,)\nprint(a, b)', nham: [
    ['print((5,), (5,))', 'Tuple một phần tử phải có dấu phẩy. `(5)` chỉ là số 5.'],
    ['print(5, 5)', 'Có dấu phẩy thì `b` là một tuple.'],
    ['print((5,), 5)', 'Bị ngược: dấu phẩy nằm ở `b`.']] },
  { ma: 'q11-tach', bai: 'PY11', code: 'x, y = (3, 8)\nx, y = y, x\nprint(x)', nham: [
    ['print(3)', 'Dòng 2 đổi chỗ hai giá trị.'],
    ['print((8, 3))', 'Dòng cuối chỉ in `x`.'],
    ['print(11)', 'Không có phép cộng nào.']] },
  { ma: 'q12-ghi-de', bai: 'PY12', code: 'kho = {"trà": 3}\nkho["trà"] = 5\nprint(kho)', nham: [
    ['print({"trà": 8})', 'Dấu `=` thay giá trị cũ, không cộng thêm.'],
    ['print({"trà": 3})', 'Dòng 2 đã đổi giá trị của khóa "trà".'],
    ['print([("trà", 3), ("trà", 5)])', 'Mỗi khóa chỉ có một giá trị.']] },
  { ma: 'q12-get', bai: 'PY12', code: 'gia = {"trà": 20}\nprint(gia.get("nước", 0))', nham: [
    ['print(20)', '20 là giá của "trà". Khóa "nước" không có trong dictionary.'],
    ['print(None)', 'None là khi không ghi giá trị dự phòng. Ở đây dự phòng là 0.'],
    ['print("nước")', '`get` trả về giá trị, không trả về khóa.']] },
  { ma: 'q12-in', bai: 'PY12', code: 'gia = {"trà": 20, "bánh": 15}\nprint(20 in gia)', nham: [
    ['print(True)', '`in` tìm trong các khóa. 20 là giá trị, không phải khóa.'],
    ['print("trà")', '`in` cho ra True hoặc False.'],
    ['print(20)', '`in` là câu hỏi có hay không.']] },
  { ma: 'q13-trung', bai: 'PY13', code: 'print(len({"An", "Vy", "An"}))', nham: [
    ['print(3)', 'Set bỏ các giá trị trùng, "An" chỉ tính một lần.'],
    ['print(1)', '"An" và "Vy" là hai giá trị khác nhau.'],
    ['print(6)', '`len()` đếm số phần tử, không đếm chữ cái.']] },
  { ma: 'q13-giao', bai: 'PY13', code: 'a = {1, 2, 3}\nb = {2, 3, 4}\nprint(sorted(a & b))', nham: [
    ['print(sorted({1, 2, 3} | {2, 3, 4}))', '`&` lấy phần chung. Gộp cả hai là `|`.'],
    ['print(sorted({1, 2, 3} - {2, 3, 4}))', 'Đó là `a - b`: phần chỉ có ở `a`.'],
    ['print([1, 4])', 'Đó là phần không chung. `&` lấy phần có ở cả hai.']] },
  { ma: 'q14-range', bai: 'PY14', code: 'tong = 0\nfor i in range(1, 4):\n    tong += i\nprint(tong)', nham: [
    ['print(10)', '`range(1, 4)` dừng trước số 4, nên chỉ có 1, 2, 3.'],
    ['print(3)', '`+=` cộng dồn cả ba lượt, không chỉ giữ lượt cuối.'],
    ['print(4)', 'Mã cộng các số lại, không in số cuối của `range`.']] },
  { ma: 'q14-thut-le', bai: 'PY14', code: 'for i in range(3):\n    x = i * 2\nprint(x)', nham: [
    ['for i in range(3):\n    x = i * 2\n    print(x)', '`print` nằm ngoài vòng lặp nên chỉ chạy một lần, sau lượt cuối.'],
    ['print(6)', '`range(3)` là 0, 1, 2, nên lượt cuối `i` bằng 2.'],
    ['print(0)', '0 là lượt đầu. Sau vòng lặp, `x` giữ giá trị của lượt cuối.']] },
  { ma: 'q14-dem', bai: 'PY14', code: 'dem = 0\nfor so in [4, 7, 10]:\n    if so >= 7:\n        dem += 1\nprint(dem)', nham: [
    ['print(1)', '7 cũng thỏa `so >= 7`.'],
    ['print(17)', 'Mã đếm số lượng (cộng 1), không cộng các số lại.'],
    ['print(3)', '4 không thỏa `so >= 7`.']] },
  { ma: 'q15-break', bai: 'PY15', code: 'for n in [2, 5, 0, 8]:\n    if n == 0:\n        break\n    print(n)', nham: [
    ['print(2)\nprint(5)\nprint(8)', '`break` dừng hẳn vòng lặp. Bỏ qua một lượt là `continue`.'],
    ['print(2)\nprint(5)\nprint(0)', 'Gặp 0 thì `break` chạy trước dòng `print`.'],
    ['print(2)\nprint(5)\nprint(0)\nprint(8)', 'Gặp 0 thì vòng lặp dừng luôn.']] },
  { ma: 'q15-while', bai: 'PY15', code: 'n = 1\nwhile n < 10:\n    n = n * 3\nprint(n)', nham: [
    ['print(9)', 'Khi n bằng 9 thì vẫn nhỏ hơn 10, nên nhân thêm một lần nữa.'],
    ['print(10)', '`n` nhân 3 mỗi lượt: 1, 3, 9, 27. Nó không dừng đúng ở 10.'],
    ['print(3)', '`while` lặp lại nhiều lượt, không chỉ một lượt.']] },
  { ma: 'q16-khong-return', bai: 'PY16', code: 'def cong(a, b):\n    tong = a + b\n\nprint(cong(2, 3))', nham: [
    ['print(5)', 'Hàm tính xong nhưng không có `return`, nên trả về None.'],
    ['print("tong")', 'Hàm không trả về gì, kể cả tên biến.'],
    ['print(2, 3)', 'Gọi hàm thì in thứ hàm trả về, không in các giá trị đưa vào.']] },
  { ma: 'q16-mac-dinh', bai: 'PY16', code: 'def gia(ly, moi_ly=20):\n    return ly * moi_ly\n\nprint(gia(2, 30))', nham: [
    ['print(40)', '20 chỉ được dùng khi không đưa giá trị. Ở đây đã đưa 30.'],
    ['print(600)', 'Giá trị đưa vào thay cho 20, không nhân cùng.'],
    ['print(50)', '`ly * moi_ly` là 2 * 30.']] },
  { ma: 'q16-return-som', bai: 'PY16', code: 'def f(ds):\n    for x in ds:\n        return x\n\nprint(f([4, 5, 6]))', nham: [
    ['print(6)', '`return` kết thúc hàm ngay ở lượt đầu.'],
    ['print([4, 5, 6])', 'Hàm trả về `x`, tức một phần tử.'],
    ['print(15)', 'Không có phép cộng nào.']] },
  { ma: 'q17-cuc-bo', bai: 'PY17', code: 'n = 1\n\ndef doi():\n    n = 5\n\ndoi()\nprint(n)', nham: [
    ['print(5)', '`n = 5` tạo biến riêng trong hàm. Biến `n` bên ngoài không đổi.'],
    ['print(6)', 'Không dòng nào cộng hai số lại.'],
    ['print(None)', 'Dòng cuối in `n`, không in kết quả của hàm.']] },
  { ma: 'q17-hai-ten-ham', bai: 'PY17', code: 'def chao():\n    return "Xin chào"\n\nf = chao\nprint(f())', nham: [
    ['print("chao")', '`chao` không có nháy nên là tên hàm, không phải chuỗi.'],
    ['print("f")', '`f()` là gọi hàm mà `f` đang trỏ tới, rồi in thứ hàm trả về.'],
    ['print(None)', 'Hàm `chao` có `return`, nên gọi nó thì có giá trị trả về.']] },
  { ma: 'q18-except', bai: 'PY18', code: 'try:\n    n = int("ba")\n    print("A")\nexcept ValueError:\n    print("B")', nham: [
    ['print("A")', '`int("ba")` báo lỗi, nên dòng `print("A")` không được chạy.'],
    ['print("A")\nprint("B")', 'Lỗi xảy ra trước dòng `print("A")`, Python nhảy thẳng xuống `except`.'],
    ['print("ba")', 'Không dòng nào in chữ "ba".']] },
  { ma: 'q18-finally', bai: 'PY18', code: 'try:\n    print(int("7"))\nexcept ValueError:\n    print("lỗi")\nfinally:\n    print("xong")', nham: [
    ['print(7)', '`finally` luôn chạy, kể cả khi không có lỗi.'],
    ['print(7)\nprint("lỗi")\nprint("xong")', '"7" đổi được sang số nên `except` không chạy.'],
    ['print("lỗi")\nprint("xong")', '`int("7")` không báo lỗi.']] },
];
