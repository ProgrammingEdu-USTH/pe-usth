// ĐỀ CỦA ĐẤU TRƯỜNG. Người soạn viết đề, lời giải và khuôn đầu vào; phần còn lại do dung.mjs tính bằng cách CHẠY mã:
// kết quả của ví dụ, bài thử, bản sai, đầu vào nhỏ nhất làm bản sai lộ ra, và đề cần tới những bài nào.
//
//   bai    bài mà đề cho luyện: lời giải phải dùng ít nhất một thứ bài đó dạy, và không dùng gì của bài sau nó
//   ra     tên biến phải gán kết quả (kiểu chương trình); không có `ra` thì đề đòi hàm solve (từ PY16)
//          Gọi đúng tên mà bài học gọi: chuỗi, list, tuple, dictionary, set.
//   viDu   đầu vào của ba ví dụ. Đừng để ví dụ chạm đúng mốc: người chơi gặp mốc đó ở bài thử rồi được chỉ ra
//   loi    lỗi tự nhiên mà phép đổi tự động không sinh được; `giang` là câu giải thích, `on` là bài nên xem lại. `chiGiang`: chỉ để
//          giải thích khi người chơi tự mắc, không cài vào chế độ Bắt lỗi (vì tìm ra nó cần kiến thức của bài sau)
//
// Đề phải khác bài tập trong bài học: đây là chỗ dùng lại kiến thức, không phải làm lại đúng bài cũ.
const nguyen = (ten, tu, den, nghia) => ({ ten, kieu: 'nguyen', tu, den, nghia });
const ds = (ten, cua, dai, nghia) => ({ ten, kieu: 'ds', cua, dai, nghia });
const so = (tu, den) => ({ kieu: 'nguyen', tu, den });
const TEN = ['An', 'Ha', 'Vy', 'Bao', 'Mai', 'Nam', 'Minh', 'Trang', 'Khanh'];
const MON = ['trà', 'nước', 'bánh', 'cà phê'];
const tenNguoi = { kieu: 'chu', tap: TEN, khop: '^.{1,20}$', yeuCau: 'phải có từ 1 tới 20 ký tự' };

export const DE = [
  /* ---------------------------------------------------------------- PY01 */
  {
    ma: 'PY01-ca-ngay', bai: 'PY01', ten: 'Doanh thu cả ngày',
    de: 'Quán bán được `sang` cốc buổi sáng và `chieu` cốc buổi chiều. Mỗi cốc giá 20 nghìn đồng.\nTính số tiền thu được cả ngày, đơn vị nghìn đồng.',
    vao: [nguyen('sang', 0, 60, 'số cốc bán buổi sáng'), nguyen('chieu', 0, 60, 'số cốc bán buổi chiều')], ra: 'tong_tien',
    viDu: [[10, 5], [8, 12], [30, 0]],
    giai: 'so_coc = sang + chieu\ntong_tien = so_coc * 20',
    loi: [
      { code: 'tong_tien = sang + chieu * 20', on: 'PY01', chiGiang: true, giang: 'Python nhân trước rồi mới cộng, nên chỉ số cốc buổi chiều được nhân với giá. Hãy tính tổng số cốc ở một dòng riêng trước.' },
      { code: 'so_coc = sang\ntong_tien = so_coc * 20', on: 'PY01', giang: 'Số cốc buổi chiều chưa được cộng vào.' },
    ],
  },
  {
    ma: 'PY01-phi-giao', bai: 'PY01', ten: 'Đơn giao tận nơi',
    de: 'Khách đặt `so_ly` ly, mỗi ly giá `gia` nghìn đồng. Cả đơn trả thêm 5 nghìn phí giao hàng, dù đặt bao nhiêu ly.\nTính tổng tiền, đơn vị nghìn đồng.',
    vao: [nguyen('so_ly', 1, 20, 'số ly khách đặt'), nguyen('gia', 10, 60, 'giá một ly')], ra: 'tong',
    viDu: [[2, 25], [3, 30], [1, 40]],
    giai: 'tong = so_ly * gia + 5',
    loi: [
      { code: 'gia_moi = gia + 5\ntong = so_ly * gia_moi', on: 'PY01', giang: 'Phí giao bị cộng vào từng ly. Đề nói cả đơn chỉ trả một lần.' },
    ],
  },
  /* ---------------------------------------------------------------- PY04 */
  {
    ma: 'PY04-cong-gia', bai: 'PY04', ten: 'Cộng hai mức giá',
    de: 'Máy quét đọc giá tiền ra dạng chuỗi, ví dụ "12" hoặc "12.5", đơn vị nghìn đồng.\nTính tổng hai giá, kết quả là một con số.',
    vao: [{ ten: 'gia_a', kieu: 'so-chu', tu: 1, den: 60, buoc: 0.5, nghia: 'giá thứ nhất, dạng chuỗi' }, { ten: 'gia_b', kieu: 'so-chu', tu: 1, den: 60, buoc: 0.5, nghia: 'giá thứ hai, dạng chuỗi' }], ra: 'tong',
    viDu: [['12', '30'], ['25', '8'], ['40', '15']],
    giai: 'tong = float(gia_a) + float(gia_b)',
    loi: [
      { code: 'tong = int(gia_a) + int(gia_b)', on: 'PY04', giang: '`int()` không đọc được chuỗi có dấu thập phân như "12.5". Giá có thể lẻ nên phải dùng `float()`.' },
    ],
  },
  {
    ma: 'PY04-tong-phut', bai: 'PY04', ten: 'Đổi hết ra phút',
    de: 'Đồng hồ bấm giờ ghi ca làm bằng hai chuỗi, ví dụ gio = "2" và phut = "30".\nTính cả ca dài bao nhiêu phút, kết quả là một con số. Ví dụ vừa rồi là 150.',
    vao: [{ ten: 'gio', kieu: 'so-chu', tu: 0, den: 12, nghia: 'số giờ, dạng chuỗi' }, { ten: 'phut', kieu: 'so-chu', tu: 0, den: 59, nghia: 'số phút, dạng chuỗi' }], ra: 'tong_phut',
    viDu: [['0', '45'], ['0', '20'], ['0', '5']],
    giai: 'tong_phut = int(gio) * 60 + int(phut)',
    loi: [
      { code: 'tong_phut = int(gio) * 100 + int(phut)', on: 'PY04', giang: 'Mã tính 1 giờ là 100 phút. Một giờ chỉ có 60 phút.' },
      { code: 'tong_phut = int(gio) + int(phut)', on: 'PY04', giang: 'Mã cộng thẳng số giờ với số phút. Phải đổi giờ ra phút trước, tức nhân với 60.' },
      { code: 'tong_phut = int(gio) * 60', on: 'PY04', giang: 'Đã đổi giờ ra phút nhưng quên cộng số phút lẻ.' },
    ],
  },
  /* ---------------------------------------------------------------- PY05 */
  {
    ma: 'PY05-banh-le', bai: 'PY05', ten: 'Bánh không đủ hộp',
    de: 'Bếp nướng `so_banh` cái bánh, xếp đầy từng hộp 6 cái.\nSau khi xếp hết các hộp đầy, còn lẻ bao nhiêu cái?',
    vao: [nguyen('so_banh', 0, 60, 'số bánh nướng được')], ra: 'con_le',
    viDu: [[8], [11], [9]],
    giai: 'con_le = so_banh % 6',
    loi: [
      { code: 'con_le = so_banh - 6', on: 'PY05', giang: 'Trừ một lần chỉ đúng khi có đúng một hộp đầy. `%` cho phần còn lại sau khi xếp hết mọi hộp.' },
    ],
  },
  {
    ma: 'PY05-tron-gio', bai: 'PY05', ten: 'Đổi phút ra giờ',
    de: 'Một ca làm kéo dài `phut` phút.\nCa đó được mấy giờ, không tính phần phút lẻ? Ví dụ 135 phút là 2 giờ.',
    vao: [nguyen('phut', 0, 600, 'độ dài ca làm, tính bằng phút')], ra: 'gio',
    viDu: [[60], [180], [240]],
    giai: 'gio = phut // 60',
    loi: [],
  },
  {
    ma: 'PY05-giam-gia', bai: 'PY05', ten: 'Giảm giá mỗi ly',
    de: 'Khách mua `so_ly` ly, giá gốc mỗi ly là `gia` nghìn đồng. Hôm nay mỗi ly được giảm `giam` nghìn.\nTính số tiền khách trả.',
    vao: [nguyen('so_ly', 1, 20, 'số ly'), nguyen('gia', 20, 60, 'giá gốc một ly'), nguyen('giam', 0, 15, 'số tiền giảm mỗi ly')], ra: 'phai_tra',
    viDu: [[1, 30, 5], [4, 25, 0], [1, 45, 10]],
    giai: 'phai_tra = so_ly * (gia - giam)',
    loi: [],
  },
  /* ---------------------------------------------------------------- PY06 */
  {
    ma: 'PY06-gach-chan', bai: 'PY06', ten: 'Gạch chân tiêu đề',
    de: 'Hóa đơn in tiêu đề, rồi một dòng gạch ngang dài đúng bằng tiêu đề.\nTạo dòng gạch đó từ dấu `-`. Tiêu đề "Menu" thì dòng gạch là "----".',
    vao: [{ ten: 'tieu_de', kieu: 'chu', tap: ['Trà', 'Menu', 'Quán A', 'Hóa đơn', 'Bữa sáng', 'Tổng tiền'], khop: '^.{1,30}$', yeuCau: 'phải có từ 1 tới 30 ký tự', nghia: 'tiêu đề' }], ra: 'gach',
    viDu: [['Menu'], ['Hóa đơn'], ['Trà']],
    giai: 'gach = "-" * len(tieu_de)',
    loi: [
      { code: 'gach = "-" * 4', on: 'PY06', giang: 'Lúc nào cũng in 4 dấu gạch thì chỉ đúng với tiêu đề có 4 ký tự. Dùng `len()` để lấy độ dài thật.' },
    ],
  },
  {
    ma: 'PY06-con-lai', bai: 'PY06', ten: 'Còn gõ được mấy ký tự',
    de: 'Tên hiển thị dài tối đa 20 ký tự. Người dùng đã gõ `ten`.\nHọ còn gõ thêm được bao nhiêu ký tự?',
    vao: [{ ten: 'ten', kieu: 'chu', tap: [...TEN, 'Nguyen Van An', 'Le Thi Thu Trang 01x'], khop: '^.{0,20}$', yeuCau: 'phải có từ 0 tới 20 ký tự', nghia: 'phần tên đã gõ' }], ra: 'con_lai',
    viDu: [['Minh'], ['Trang'], ['An']],
    giai: 'con_lai = 20 - len(ten)',
    loi: [
      { code: 'con_lai = len(ten) - 20', on: 'PY06', giang: 'Phép trừ bị ngược: lấy tối đa trừ phần đã gõ thì mới ra phần còn lại.' },
    ],
  },
  {
    ma: 'PY06-khop-mat-khau', bai: 'PY06', ten: 'Gõ lại mật khẩu',
    de: 'Màn đăng ký bắt gõ mật khẩu hai lần: `lan_1` và `lan_2`.\nKết quả là True nếu hai lần giống hệt nhau, False nếu khác.',
    vao: [
      { ten: 'lan_1', kieu: 'chu', tap: ['a1', 'a2', 'meo', 'meo9', 'Meo9', 'meo99'], khop: '^.{1,20}$', yeuCau: 'phải có từ 1 tới 20 ký tự', nghia: 'mật khẩu gõ lần một' },
      { ten: 'lan_2', kieu: 'chu', tap: ['a1', 'a2', 'meo', 'meo9', 'Meo9', 'meo99'], khop: '^.{1,20}$', yeuCau: 'phải có từ 1 tới 20 ký tự', nghia: 'mật khẩu gõ lần hai' },
    ], ra: 'khop',
    viDu: [['meo9', 'meo9'], ['meo9', 'quan12'], ['a1', 'meo9']],
    giai: 'khop = lan_1 == lan_2',
    loi: [
      { code: 'khop = len(lan_1) == len(lan_2)', on: 'PY06', giang: 'Mã này chỉ so độ dài. Hai mật khẩu khác nhau mà dài bằng nhau vẫn được tính là khớp.' },
    ],
  },
  /* ---------------------------------------------------------------- PY07 */
  {
    ma: 'PY07-che-so', bai: 'PY07', ten: 'Che số điện thoại',
    de: 'Màn gọi khách chỉ hiện ba dấu sao rồi tới 3 chữ số cuối, ví dụ "0912345678" thành "***678".\nSố điện thoại có từ 9 tới 11 chữ số.',
    vao: [{ ten: 'sdt', kieu: 'chu', tap: ['091234567', '028765432', '0912345678', '0387654321', '02438765432', '84912345678'], khop: '^\\d{9,11}$', yeuCau: 'phải có từ 9 tới 11 chữ số', nghia: 'số điện thoại' }], ra: 'hien',
    viDu: [['0912345678'], ['0387654321'], ['0555123999']],
    giai: 'hien = "***" + sdt[-3:]',
    loi: [
      { code: 'hien = "***" + sdt[7:]', on: 'PY07', giang: 'Cắt từ vị trí 7 chỉ đúng với số có 10 chữ số. Đếm từ cuối bằng `[-3:]` thì dài bao nhiêu cũng đúng.' },
    ],
  },
  {
    ma: 'PY07-ky-hieu', bai: 'PY07', ten: 'Ký hiệu nhân viên',
    de: 'Quán ghi ca làm bằng ký hiệu gồm hai ký tự: ký tự đầu và ký tự cuối của tên. "Trang" thành "Tg".',
    vao: [{ ...tenNguoi, ten: 'ten', nghia: 'tên nhân viên' }], ra: 'ky_hieu',
    viDu: [['Trang'], ['Khanh'], ['Quynh']],
    giai: 'ky_hieu = ten[0] + ten[-1]',
    loi: [
      { code: 'ky_hieu = ten[0] + ten[4]', on: 'PY07', giang: 'Vị trí 4 chỉ là ký tự cuối khi tên có đúng 5 ký tự. `[-1]` luôn là ký tự cuối.' },
    ],
  },
  /* ---------------------------------------------------------------- PY08 */
  {
    ma: 'PY08-email', bai: 'PY08', ten: 'Làm sạch email',
    de: 'Người dùng gõ email, có khi thừa dấu cách ở hai đầu, có khi lẫn chữ hoa.\nBỏ dấu cách ở hai đầu và đổi hết sang chữ thường.',
    vao: [{ ten: 'email', kieu: 'chu', tap: ['a@b.vn', 'A@b.vn', ' a@b.vn', 'ha@pe.vn', 'Ha@pe.vn', ' ha@pe.vn', 'ha@pe.vn ', ' Ha@PE.vn '], khop: '^.{3,40}$', yeuCau: 'phải có từ 3 tới 40 ký tự', nghia: 'email vừa gõ' }], ra: 'sach',
    viDu: [[' Ha@PE.vn '], ['ha@pe.vn'], ['  minh@pe.vn']],
    giai: 'sach = email.strip().lower()',
    loi: [
      { code: 'sach = email.rstrip().lower()', on: 'PY08', giang: '`rstrip()` chỉ bỏ dấu cách bên phải. Dấu cách ở đầu vẫn còn.' },
    ],
  },
  {
    ma: 'PY08-the-ban', bai: 'PY08', ten: 'Số trên thẻ bàn',
    de: 'Thẻ bàn luôn in 3 chữ số: bàn "7" in là "007", bàn "45" in là "045".\nSố bàn `so_ban` ở dạng chuỗi.',
    vao: [{ ten: 'so_ban', kieu: 'so-chu', tu: 1, den: 120, nghia: 'số bàn, dạng chuỗi' }], ra: 'the',
    viDu: [['7'], ['3'], ['9']],
    giai: 'the = so_ban.zfill(3)',
    loi: [
      { code: 'the = "00" + so_ban', on: 'PY08', giang: 'Lúc nào cũng thêm hai số 0 thì chỉ đúng với bàn có một chữ số. `zfill(3)` tự thêm cho đủ ba.' },
    ],
  },
  {
    ma: 'PY08-nhan-can', bai: 'PY08', ten: 'Nhãn cân trái cây',
    de: 'Cân in nhãn gồm tên món, dấu hai chấm, một dấu cách, rồi số kg với đúng hai chữ số sau dấu chấm.\nMón "cam" nặng 0.75 kg thì nhãn là "cam: 0.75".',
    vao: [{ ten: 'mon', kieu: 'chu', tap: ['cam', 'nho', 'táo', 'chuối'], khop: '^.{1,20}$', yeuCau: 'phải có từ 1 tới 20 ký tự', nghia: 'tên món' }, { ten: 'kg', kieu: 'thuc', tu: 0.05, den: 10, buoc: 0.05, nghia: 'cân nặng, tính bằng kg' }], ra: 'nhan',
    viDu: [['cam', 0.75], ['nho', 1.25], ['táo', 2.35]],
    giai: 'nhan = f"{mon}: {kg:.2f}"',
    loi: [
      { code: 'nhan = f"{mon}: {kg}"', on: 'PY08', giang: 'Không có `:.2f` thì 1.5 in ra là "1.5", chỉ có một chữ số sau dấu chấm. Nhãn cần đủ hai: "1.50".' },
    ],
  },
  /* ---------------------------------------------------------------- PY09 */
  {
    ma: 'PY09-gia-ve', bai: 'PY09', ten: 'Giá vé theo tuổi',
    de: 'Khu vui chơi tính vé theo tuổi, đơn vị nghìn đồng:\n• dưới 6 tuổi: 0\n• từ 6 tới 17 tuổi: 30\n• từ 18 tuổi: 50',
    vao: [nguyen('tuoi', 0, 80, 'tuổi của khách')], ra: 'gia',
    viDu: [[3], [10], [40]],
    giai: 'if tuoi < 6:\n    gia = 0\nelif tuoi < 18:\n    gia = 30\nelse:\n    gia = 50',
    loi: [],
  },
  {
    ma: 'PY09-qua-mon', bai: 'PY09', ten: 'Có được qua môn không',
    de: 'Sinh viên qua môn khi điểm từ 5 trở lên và vắng không quá 3 buổi.\nKết quả là True hoặc False.',
    vao: [nguyen('diem', 0, 10, 'điểm môn học'), nguyen('vang', 0, 12, 'số buổi vắng')], ra: 'qua',
    viDu: [[8, 1], [3, 6], [9, 0]],
    giai: 'qua = diem >= 5 and vang <= 3',
    loi: [],
  },
  {
    ma: 'PY09-tu-lanh', bai: 'PY09', ten: 'Nhiệt độ tủ lạnh',
    de: 'Tủ lạnh an toàn khi nhiệt độ từ 2 tới 8 độ, tính cả 2 và 8.\nKết quả là True hoặc False.',
    vao: [nguyen('do', -5, 20, 'nhiệt độ đo được')], ra: 'an_toan',
    viDu: [[5], [4], [6]],
    giai: 'an_toan = 2 <= do <= 8',
    loi: [
      { code: 'an_toan = do >= 2 or do <= 8', on: 'PY09', giang: 'Với `or`, số nào cũng thỏa ít nhất một vế nên lúc nào cũng ra True. Cần cả hai vế cùng đúng.' },
    ],
  },
  /* ---------------------------------------------------------------- PY10 */
  {
    ma: 'PY10-hang-doi', bai: 'PY10', ten: 'Hàng đợi gọi món',
    de: 'Danh sách (list) `hang` là tên người đang xếp hàng. Khách `moi` vào cuối hàng, sau đó người đứng đầu được phục vụ và rời hàng.\nHàng còn lại những ai? Hàng ban đầu có thể trống.',
    vao: [ds('hang', tenNguoi, [0, 5], 'người đang xếp hàng, đầu danh sách là đầu hàng'), { ...tenNguoi, ten: 'moi', nghia: 'khách vừa tới' }], ra: 'con_lai',
    viDu: [[['An', 'Vy'], 'Nam'], [['Ha', 'Bao', 'Mai'], 'An'], [['Minh'], 'Vy']],
    giai: 'hang.append(moi)\nhang.pop(0)\ncon_lai = hang',
    loi: [
      { code: 'hang.pop(0)\nhang.append(moi)\ncon_lai = hang', on: 'PY10', giang: 'Bỏ người đầu trước khi khách mới vào. Hàng trống thì không có ai để bỏ nên Python báo lỗi.' },
      { code: 'hang.append(moi)\nhang.pop()\ncon_lai = hang', on: 'PY10', giang: '`pop()` không có số thì bỏ người cuối, tức là khách vừa tới. Người đứng đầu ở vị trí 0.' },
    ],
  },
  {
    ma: 'PY10-cao-nhat', bai: 'PY10', ten: 'Điểm cao nhất',
    de: 'Danh sách (list) `diem` có ít nhất một điểm, thứ tự lộn xộn.\nTìm điểm cao nhất.',
    vao: [ds('diem', so(0, 10), [1, 7], 'các điểm')], ra: 'cao_nhat',
    viDu: [[[5, 7, 9]], [[4, 8]], [[6]]],
    giai: 'diem.sort()\ncao_nhat = diem[-1]',
    loi: [
      { code: 'cao_nhat = diem[-1]', on: 'PY10', giang: 'Mã lấy điểm đứng cuối, chỉ đúng khi danh sách đã xếp từ thấp tới cao. Còn thiếu `diem.sort()`.' },
    ],
  },
  /* ---------------------------------------------------------------- PY11 */
  {
    ma: 'PY11-hoa-don', bai: 'PY11', ten: 'Đọc một dòng hóa đơn',
    de: 'Biến `don` là một bộ (tuple) gồm ba số theo đúng thứ tự: số ly, giá một ly, phí giao của cả đơn.\nTính số tiền khách trả.',
    vao: [{ ten: 'don', kieu: 'bo', cac: [{ kieu: 'nguyen', tu: 1, den: 12 }, { kieu: 'nguyen', tu: 10, den: 60 }, { kieu: 'nguyen', tu: 0, den: 30 }], nghia: '(số ly, giá một ly, phí giao)' }], ra: 'phai_tra',
    viDu: [[[1, 25, 10]], [[3, 30, 15]], [[1, 40, 0]]],
    giai: 'so_ly, gia, phi = don\nphai_tra = so_ly * gia + phi',
    loi: [
      { code: 'so_ly, phi, gia = don\nphai_tra = so_ly * gia + phi', on: 'PY11', giang: 'Tách bộ phải theo đúng thứ tự trong bộ. Ở đây `gia` và `phi` bị đổi chỗ.' },
      { code: 'so_ly, gia, phi = don\nphai_tra = so_ly * gia', on: 'PY11', giang: 'Đã tách được `phi` nhưng chưa cộng vào tiền phải trả.' },
    ],
  },
  {
    ma: 'PY11-doi-cho', bai: 'PY11', ten: 'Đổi ca cho nhau',
    de: 'Hai bạn đổi ca làm cho nhau. Biến `ca` là một bộ (tuple) gồm hai tên: (ca sáng, ca chiều).\nTạo bộ mới sau khi đổi.',
    vao: [{ ten: 'ca', kieu: 'bo', cac: [tenNguoi, tenNguoi], nghia: '(người ca sáng, người ca chiều)' }], ra: 'ca_moi',
    viDu: [[['An', 'Vy']], [['Nam', 'Ha']], [['Mai', 'Bao']]],
    giai: 'sang, chieu = ca\nca_moi = (chieu, sang)',
    loi: [
      { code: 'sang, chieu = ca\nsang = chieu\nchieu = sang\nca_moi = (sang, chieu)', on: 'PY11', giang: '`sang` bị ghi đè trước khi được dùng, nên tên ca sáng ban đầu không còn nữa.' },
    ],
  },
  /* ---------------------------------------------------------------- PY12 */
  {
    ma: 'PY12-gia-mon', bai: 'PY12', ten: 'Tra giá món',
    de: 'Dictionary `bang_gia` cho biết giá từng món. Khách hỏi món `mon`.\nLấy giá của món đó. Món không có trong bảng thì kết quả là 0.',
    vao: [{ ten: 'bang_gia', kieu: 'tu-dien', khoa: MON, gia: { kieu: 'nguyen', tu: 1, den: 60 }, dai: [0, 4], nghia: 'giá từng món' }, { ten: 'mon', kieu: 'chu', tap: MON, khop: '^.{1,20}$', yeuCau: 'phải có từ 1 tới 20 ký tự', nghia: 'món khách hỏi' }], ra: 'gia',
    viDu: [[{ trà: 20, bánh: 15 }, 'trà'], [{ 'cà phê': 30 }, 'cà phê'], [{ trà: 20, nước: 10 }, 'nước']],
    giai: 'gia = bang_gia.get(mon, 0)',
    loi: [],
  },
  {
    ma: 'PY12-nhap-kho', bai: 'PY12', ten: 'Nhập thêm hàng',
    de: 'Dictionary `kho` ghi số lượng còn của từng món. Quán vừa nhập thêm `them` phần của món `mon`.\nTạo kho sau khi nhập. Món chưa có trong kho thì thêm vào.',
    vao: [{ ten: 'kho', kieu: 'tu-dien', khoa: MON, gia: { kieu: 'nguyen', tu: 0, den: 40 }, dai: [0, 4], nghia: 'số lượng còn của từng món' }, { ten: 'mon', kieu: 'chu', tap: MON, khop: '^.{1,20}$', yeuCau: 'phải có từ 1 tới 20 ký tự', nghia: 'món vừa nhập' }, nguyen('them', 1, 30, 'số phần nhập thêm')], ra: 'kho_moi',
    viDu: [[{ trà: 5 }, 'trà', 10], [{ bánh: 3, nước: 8 }, 'nước', 4], [{ 'cà phê': 12 }, 'cà phê', 6]],
    giai: 'kho[mon] = kho.get(mon, 0) + them\nkho_moi = kho',
    loi: [
      { code: 'kho[mon] = them\nkho_moi = kho', on: 'PY12', giang: 'Gán thẳng `them` là xóa mất số còn trong kho. Phải lấy số cũ ra rồi cộng thêm.' },
    ],
  },
  /* ---------------------------------------------------------------- PY13 */
  {
    ma: 'PY13-vang-mat', bai: 'PY13', ten: 'Ai vắng mặt',
    de: 'Danh sách (list) `lop` có tên cả lớp, `co_mat` có tên các bạn đã điểm danh. Có thể có bạn lớp khác điểm danh nhầm, hoặc một bạn điểm danh hai lần.\nTạo list các bạn trong lớp mà vắng, xếp theo bảng chữ cái, mỗi bạn một lần.',
    vao: [ds('lop', tenNguoi, [1, 6], 'tên cả lớp'), ds('co_mat', tenNguoi, [0, 6], 'tên các bạn đã điểm danh')], ra: 'vang',
    viDu: [[['Vy', 'An', 'Nam'], ['An']], [['Ha', 'Mai'], []], [['Minh', 'Bao', 'An'], ['Bao', 'Ha']]],
    giai: 'vang = sorted(set(lop) - set(co_mat))',
    loi: [
      { code: 'vang = sorted(set(co_mat) - set(lop))', on: 'PY13', giang: 'Phép trừ hai set bị ngược: phải lấy cả lớp bớt đi các bạn có mặt.' },
    ],
  },
  {
    ma: 'PY13-khach-khac-nhau', bai: 'PY13', ten: 'Có bao nhiêu khách',
    de: 'Danh sách (list) `ghe` ghi tên khách mỗi lần họ ghé quán. Một người có thể ghé nhiều lần.\nHôm nay có bao nhiêu khách khác nhau?',
    vao: [ds('ghe', tenNguoi, [0, 7], 'tên khách theo từng lần ghé')], ra: 'so_khach',
    viDu: [[['An', 'Vy', 'Nam']], [['Ha', 'Mai']], [['Minh']]],
    giai: 'so_khach = len(set(ghe))',
    loi: [],
  },
  /* ---------------------------------------------------------------- PY14 */
  {
    ma: 'PY14-di-tre', bai: 'PY14', ten: 'Đếm người đi trễ',
    de: 'Danh sách (list) `den` ghi số phút mỗi người tới sau giờ mở cửa.\nTới sau hơn 15 phút là trễ. Đếm số người trễ.',
    vao: [ds('den', so(0, 40), [0, 7], 'số phút tới sau giờ mở cửa')], ra: 'tre',
    viDu: [[[5, 20, 30]], [[0, 16]], [[25, 3, 40, 18]]],
    giai: 'tre = 0\nfor phut in den:\n    if phut > 15:\n        tre += 1',
    loi: [
      { code: 'tre = 0\nfor phut in den:\n    if phut > 15:\n        tre = tre + phut', on: 'PY14', giang: 'Mã cộng số phút trễ. Đề hỏi có bao nhiêu người, nên mỗi người chỉ thêm 1.' },
    ],
  },
  {
    ma: 'PY14-lan-tang', bai: 'PY14', ten: 'Mấy lần bán tăng',
    de: 'Danh sách (list) `ban` ghi số cốc bán được mỗi ngày.\nĐếm số ngày bán được nhiều hơn ngày liền trước, dù chỉ hơn một cốc. Bán bằng nhau thì không tính.',
    vao: [ds('ban', so(0, 50), [0, 7], 'số cốc bán mỗi ngày')], ra: 'lan_tang',
    viDu: [[[10, 15, 12]], [[5, 8, 11, 9]], [[20, 14, 30, 7]]],
    giai: 'lan_tang = 0\nfor i in range(1, len(ban)):\n    if ban[i] > ban[i - 1]:\n        lan_tang += 1',
    loi: [
      { code: 'lan_tang = 0\nfor i in range(1, len(ban)):\n    if ban[i] > ban[0]:\n        lan_tang += 1', on: 'PY14', giang: 'Mã luôn so với ngày đầu tiên. Đề đòi so với ngày liền trước, tức `ban[i - 1]`.' },
    ],
  },
  {
    ma: 'PY14-tong-don', bai: 'PY14', ten: 'Cộng cả hóa đơn',
    de: 'Danh sách (list) `don` gồm nhiều dòng, mỗi dòng là một tuple (số ly, giá một ly).\nTính tổng tiền của cả hóa đơn. Hóa đơn trống thì tổng là 0.',
    vao: [ds('don', { kieu: 'bo', cac: [{ kieu: 'nguyen', tu: 1, den: 9 }, { kieu: 'nguyen', tu: 10, den: 60 }] }, [0, 5], 'các dòng (số ly, giá một ly)')], ra: 'tong',
    viDu: [[[[2, 20], [1, 30]]], [[[3, 15]]], [[[1, 25], [2, 10], [1, 40]]]],
    giai: 'tong = 0\nfor so_ly, gia in don:\n    tong += so_ly * gia',
    loi: [
      { code: 'tong = 0\nfor so_ly, gia in don:\n    tong += gia', on: 'PY14', giang: 'Mỗi dòng mới cộng giá của một ly, quên nhân với số ly.' },
    ],
  },
  /* ---------------------------------------------------------------- PY15 */
  {
    ma: 'PY15-dong-cua', bai: 'PY15', ten: 'Đếm tới lúc đóng cửa',
    de: 'Danh sách (list) `don` ghi số ly của từng đơn. Số 0 là lúc quán đóng cửa, mọi số sau nó không tính.\nTính tổng số ly bán trước khi đóng cửa.',
    vao: [ds('don', so(0, 9), [0, 7], 'số ly từng đơn, 0 là đóng cửa')], ra: 'tong',
    viDu: [[[3, 2, 0]], [[4, 1, 5]], [[6, 0]]],
    giai: 'tong = 0\nfor so in don:\n    if so == 0:\n        break\n    tong += so',
    loi: [],
  },
  {
    ma: 'PY15-heo-dat', bai: 'PY15', ten: 'Heo đất',
    de: 'Heo đất đang có `dang_co` nghìn. Mỗi ngày bỏ thêm `moi_ngay` nghìn.\nSau bao nhiêu ngày thì có từ `muc_tieu` nghìn trở lên? Đủ sẵn rồi thì là 0 ngày.',
    vao: [nguyen('dang_co', 0, 50, 'số tiền đang có'), nguyen('moi_ngay', 1, 20, 'số tiền bỏ thêm mỗi ngày'), nguyen('muc_tieu', 1, 100, 'số tiền muốn có')], ra: 'so_ngay',
    viDu: [[10, 7, 30], [0, 15, 40], [5, 9, 50]],
    giai: 'so_ngay = 0\nwhile dang_co < muc_tieu:\n    dang_co += moi_ngay\n    so_ngay += 1',
    loi: [
      { code: 'so_ngay = (muc_tieu - dang_co) // moi_ngay + 1', on: 'PY15', giang: 'Khi chia hết, `//` rồi cộng 1 là thừa một ngày. Khi tiền đã đủ từ trước, công thức có thể ra số âm, trong khi phải là 0.' },
    ],
  },
  /* ---------------------------------------------------------------- PY16 */
  {
    ma: 'PY16-trung-binh', bai: 'PY16', ten: 'Bỏ điểm thấp nhất',
    de: 'Viết hàm `solve(diem)` nhận danh sách (list) điểm, bỏ đi một điểm thấp nhất rồi trả về trung bình các điểm còn lại.\nDanh sách có ít hơn 2 điểm thì trả về 0.',
    vao: [ds('diem', so(0, 10), [0, 6], 'các điểm')],
    viDu: [[[6, 8, 10]], [[4, 9]], [[7, 7, 1, 10]]],
    giai: 'def solve(diem):\n    if len(diem) < 2:\n        return 0\n    return (sum(diem) - min(diem)) / (len(diem) - 1)',
    loi: [
      { code: 'def solve(diem):\n    if len(diem) < 2:\n        return 0\n    return (sum(diem) - min(diem)) / len(diem)', on: 'PY16', giang: 'Đã bỏ một điểm thì phải chia cho số điểm còn lại, tức `len(diem) - 1`.' },
    ],
  },
  {
    ma: 'PY16-chenh-lech', bai: 'PY16', ten: 'Chênh lệch nhiệt độ',
    de: 'Viết hàm `solve(do)` nhận danh sách (list) nhiệt độ trong ngày, trả về chênh lệch giữa lúc nóng nhất và lạnh nhất.\nNhiệt độ có thể âm. Danh sách có ít nhất một số.',
    vao: [ds('do', so(-10, 35), [1, 6], 'nhiệt độ các lần đo')],
    viDu: [[[25, 31, 28]], [[-2, 10, 4]], [[18, 22]]],
    giai: 'def solve(do):\n    return max(do) - min(do)',
    loi: [
      { code: 'def solve(do):\n    cao = 0\n    for x in do:\n        if x > cao:\n            cao = x\n    return cao - min(do)', on: 'PY16', giang: 'Biến `cao` bắt đầu từ 0. Ngày mà mọi nhiệt độ đều âm thì không số nào vượt được 0.' },
      { code: 'def solve(do):\n    return do[-1] - do[0]', on: 'PY16', giang: 'Mã lấy số cuối trừ số đầu, chỉ đúng khi danh sách tăng dần. Phải tìm lớn nhất và nhỏ nhất.' },
    ],
  },
  {
    ma: 'PY16-tim-dau', bai: 'PY16', ten: 'Khách đứng thứ mấy',
    de: 'Viết hàm `solve(hang, ten)` trả về vị trí của `ten` trong danh sách (list) `hang`, đếm từ 0.\nCó hai người trùng tên thì lấy người đứng trước. Không có ai tên đó thì trả về -1.',
    vao: [ds('hang', tenNguoi, [0, 6], 'người đang xếp hàng'), { ...tenNguoi, ten: 'ten', nghia: 'tên cần tìm' }],
    viDu: [[['An', 'Vy', 'Nam'], 'An'], [['Ha', 'Mai'], 'Ha'], [['Bao'], 'Vy']],
    giai: 'def solve(hang, ten):\n    for i in range(len(hang)):\n        if hang[i] == ten:\n            return i\n    return -1',
    loi: [
      { code: 'def solve(hang, ten):\n    for i in range(len(hang)):\n        if hang[i] == ten:\n            return i\n        else:\n            return -1\n    return -1', on: 'PY16', giang: '`return` kết thúc hàm ngay. Người đầu tiên không khớp là hàm đã trả -1, chưa kịp xem những người sau.' },
    ],
  },
  /* ---------------------------------------------------------------- PY17 */
  {
    ma: 'PY17-phi-giao', bai: 'PY17', ten: 'Phí giao từng đơn',
    de: 'Viết hàm `solve(don)` nhận danh sách (list) tiền của các đơn, trả về tổng số tiền phải thu.\nĐơn từ 200 nghìn trở lên được miễn phí giao, đơn nhỏ hơn cộng thêm 15 nghìn.\nNên tách phần tính phí thành một hàm riêng cho dễ đọc. Máy chỉ chấm kết quả.',
    vao: [ds('don', so(50, 300), [0, 5], 'tiền của từng đơn')],
    viDu: [[[100, 250]], [[80]], [[300, 210, 60]]],
    giai: 'def solve(don):\n    def phi_giao(tien):\n        if tien >= 200:\n            return 0\n        return 15\n\n    tong = 0\n    for tien in don:\n        tong += tien + phi_giao(tien)\n    return tong',
    loi: [
      { code: 'def solve(don):\n    def phi_giao(tien):\n        if tien >= 200:\n            return 0\n        return 15\n\n    tong = 0\n    for tien in don:\n        tong += tien\n    return tong + phi_giao(tong)', on: 'PY17', giang: 'Phí được tính một lần trên tổng tiền. Đề đòi xét phí cho từng đơn.' },
    ],
  },
  /* ---------------------------------------------------------------- PY18 */
  {
    ma: 'PY18-tong-o', bai: 'PY18', ten: 'Cộng các ô hợp lệ',
    de: 'Viết hàm `solve(o_nhap)` nhận danh sách (list) các chuỗi mà nhân viên gõ, trả về tổng các ô là số nguyên.\nÔ nào không đổi được sang số nguyên thì bỏ qua, các ô sau vẫn phải tính.',
    vao: [ds('o_nhap', { kieu: 'chu', tap: ['', 'x', '3', '7', '12', '-4', '2.5', 'hai', '20'], khop: '^.{0,10}$', yeuCau: 'phải có từ 0 tới 10 ký tự' }, [0, 6], 'nội dung các ô')],
    viDu: [[['3', '12']], [['7', '20', 'x']], [['12']]],
    giai: 'def solve(o_nhap):\n    tong = 0\n    for o in o_nhap:\n        try:\n            tong += int(o)\n        except ValueError:\n            continue\n    return tong',
    loi: [
      { code: 'def solve(o_nhap):\n    tong = 0\n    try:\n        for o in o_nhap:\n            tong += int(o)\n    except ValueError:\n        return 0\n    return tong', on: 'PY18', giang: '`try` bọc cả vòng lặp, nên một ô hỏng là mất luôn các ô đã cộng.' },
    ],
  },
  {
    ma: 'PY18-doc-so-ly', bai: 'PY18', ten: 'Đọc số ly khách gõ',
    de: 'Viết hàm `solve(chu)` đổi chuỗi khách gõ thành số ly.\nTrả về số đó nếu nó là số nguyên từ 1 tới 20. Mọi trường hợp khác trả về 0.',
    vao: [{ ten: 'chu', kieu: 'chu', tap: ['', '0', '1', '5', '-3', '20', '21', '12', '2.5', 'hai', '100'], khop: '^.{0,10}$', yeuCau: 'phải có từ 0 tới 10 ký tự', nghia: 'chuỗi khách gõ' }],
    viDu: [['5'], ['12'], ['hai']],
    giai: 'def solve(chu):\n    try:\n        so = int(chu)\n    except ValueError:\n        return 0\n    if 1 <= so <= 20:\n        return so\n    return 0',
    loi: [
      { code: 'def solve(chu):\n    try:\n        return int(chu)\n    except ValueError:\n        return 0', on: 'PY18', giang: 'Mã vẫn trả về cả số ngoài khoảng, như 100 hay -3. Đề chỉ nhận từ 1 tới 20, số khác phải trả về 0.' },
      { code: 'def solve(chu):\n    try:\n        so = int(chu)\n    except ValueError:\n        return 0\n    return 0', on: 'PY16', giang: 'Mã đọc được số hợp lệ nhưng không trả về số đó, nên lúc nào cũng ra 0.' },
    ],
  },
];
