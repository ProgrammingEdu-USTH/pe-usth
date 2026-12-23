/**
 * DỰ ÁN NHỎ của Bàn thí nghiệm: mỗi dự án hai hàm. Hàm đầu có sẵn và sai một chỗ, người học tìm ra đầu vào làm nó sai rồi
 * sửa. Hàm thứ hai để trống cho người học viết. Cả hai được so với bản mẫu trên hàng trăm đầu vào bằng "Thử cho hỏng".
 *
 * Bản mẫu là nơi DUY NHẤT khai luật của đề, kể cả đầu vào nào hợp lệ: ngoài phạm vi thì nó `raise ValueError`, và bộ thử tự
 * bỏ qua đầu vào đó. Câu trong `raise` là câu người học đọc khi gõ số ngoài phạm vi.
 *
 * `neo` là những ca lần nào cũng chạy. Đầu vào còn lại do bộ thử tự nghĩ ra từ mã đang có, nên không được dựa vào nó để chắc
 * rằng ví dụ trong đề đã được thử.
 *
 * Đổi đề, bản mẫu hay mã có sẵn thì tăng `phienBan`: bản lưu dở của người học bị bỏ thay vì chấm theo đề mới.
 */
export type OGo = {
  nhan: string;
  /** Giá trị điền sẵn, luôn là một đầu vào mà mã có sẵn làm ĐÚNG. */
  san: string;
  /** `so`: số nguyên. `tran`: các tỉ số cách nhau bằng dấu phẩy, `2-1, 0-0`. */
  kieu: 'so' | 'tran';
};

/** `[đối số viết thành một list Python, kết quả viết bằng repr của Python]` */
export type CaNeo = readonly [vao: string, ra: string];

export type HamDuAn = {
  ten: string;
  /** Việc của hàm, một câu. */
  viec: string;
  /** Luật của đề, mỗi luật một dòng. */
  luat: readonly string[];
  /** Mã đặt sẵn vào ô soạn: bản sai một chỗ, hoặc dòng `def` cùng chỗ trống. */
  coSan: string;
  mau: string;
  /** Một cách viết dễ đọc, chỉ dùng thứ đã học. Người học mở được sau khi đã xem hết gợi ý. */
  cachViet: string;
  /** Bài học dạy đúng thứ dễ hỏng nhất ở hàm này. Chỉ MỘT bài: kết quả được ghi vào hồ sơ cho bài đó, ghi lan ra là nói oan. */
  bai: string;
  neo: readonly CaNeo[];
  /** Lời gọi nối vào cuối mã trước khi thử, để bộ thử biết kiểu và cỡ của từng đối số. */
  goi: readonly string[];
  /** Mở lần lượt. Câu cuối gần như chỉ ra dòng cần viết. */
  goiY: readonly string[];
};

export type DuAnNho = {
  id: string;
  ten: string;
  phienBan: number;
  soThich: 'music' | 'cafe' | 'football' | 'game';
  phut: number;
  /** Trên thẻ gợi ý: xong thì có gì trong tay. */
  sanPham: string;
  /** Chặng 1: chuyện gì đang hỏng, và người học phải tìm cái gì. */
  chuyen: string;
  o: readonly OGo[];
  /** Bài cần học trước để sửa và viết được, theo thứ tự giáo trình. Bước tìm chỗ hỏng thì không cần bài nào. */
  can: readonly string[];
  ham: readonly [HamDuAn, HamDuAn];
  /** Chương trình dùng cả hai hàm, mở ở /ide khi xong. */
  chuongTrinh: string;
};

const DONG_HO: DuAnNho = {
  id: 'dong-ho-bai-hat',
  ten: 'Đồng hồ bài hát',
  phienBan: 1,
  soThich: 'music',
  phut: 10,
  sanPham: 'Dòng thời gian như trong máy nghe nhạc: 3:05 [####------] 7:20',
  chuyen: 'Hàm này đổi số giây thành phút:giây cho máy nghe nhạc. Có bài hát nó hiện sai. Tìm một bài như thế.',
  o: [{ nhan: 'Bài hát dài (giây)', san: '215', kieu: 'so' }],
  can: ['PY05', 'PY06', 'PY08', 'PY16'],
  ham: [
    {
      ten: 'thoi_luong',
      viec: 'Đổi số giây thành phút:giây.',
      luat: ['Phần giây luôn có hai chữ số, như `3:05`.', 'Bài dài hơn một tiếng vẫn viết bằng phút, như `75:00`.'],
      coSan: `def thoi_luong(giay):
    phut = giay // 60
    con_lai = giay % 60
    return f"{phut}:{con_lai}"`,
      mau: `def thoi_luong(giay):
    if not isinstance(giay, int) or not 0 <= giay <= 36000:
        raise ValueError("Số giây là số nguyên từ 0 tới 36000.")
    return f"{giay // 60}:{giay % 60:02d}"`,
      cachViet: `def thoi_luong(giay):
    phut = giay // 60
    con_lai = str(giay % 60).zfill(2)
    return f"{phut}:{con_lai}"`,
      bai: 'PY08',
      neo: [['[215]', "'3:35'"], ['[180]', "'3:00'"], ['[65]', "'1:05'"], ['[0]', "'0:00'"], ['[4500]', "'75:00'"]],
      goi: ['thoi_luong(215)', 'thoi_luong(65)', 'thoi_luong(3600)'],
      goiY: [
        'Phút tính đúng rồi. Nhìn phần sau dấu hai chấm: khi `con_lai` là 5 thì phải viết ra `05`.',
        'Bài Chuẩn hóa và định dạng văn bản có `zfill`: `"23".zfill(4)` ra `0023`. Ở đây cần đủ 2 chữ số, và phải đổi số thành chữ bằng `str` trước.',
      ],
    },
    {
      ten: 'thanh_chay',
      viec: 'Vẽ thanh chạy 10 ô: ô đã nghe là `#`, ô chưa nghe là `-`.',
      luat: ['Nghe 90 giây của bài 180 giây là một nửa: `#####-----`.', 'Ô chưa nghe trọn thì chưa tô, nên phải làm tròn xuống.'],
      coSan: `def thanh_chay(da_nghe, tong):
    # viết tiếp ở đây
    return ""`,
      mau: `def thanh_chay(da_nghe, tong):
    if not isinstance(da_nghe, int) or not isinstance(tong, int) or not 1 <= tong <= 36000 or not 0 <= da_nghe <= tong:
        raise ValueError("Bài dài từ 1 giây, và phần đã nghe không dài hơn cả bài.")
    o = da_nghe * 10 // tong
    return "#" * o + "-" * (10 - o)`,
      cachViet: `def thanh_chay(da_nghe, tong):
    o = da_nghe * 10 // tong
    return "#" * o + "-" * (10 - o)`,
      bai: 'PY06',
      neo: [['[90, 180]', "'#####-----'"], ['[0, 200]', "'----------'"], ['[200, 200]', "'##########'"], ['[199, 200]', "'#########-'"], ['[1, 7]', "'#---------'"]],
      goi: ['thanh_chay(90, 180)', 'thanh_chay(30, 200)', 'thanh_chay(200, 200)'],
      goiY: [
        'Đếm số ô phải tô trước. Nghe hết bài là 10 ô, nghe một nửa là 5 ô.',
        'Số ô là `da_nghe * 10 // tong`. Lặp một ký tự bằng phép nhân: `"-" * 5` ra `-----`. Hai loại ô cộng lại luôn là 10.',
      ],
    },
  ],
  chuongTrinh: `ten = input("Tên bài hát: ")
tong = int(input("Bài dài bao nhiêu giây? "))
da_nghe = int(input("Đang nghe tới giây thứ mấy? "))

print(ten)
print(thoi_luong(da_nghe), "[" + thanh_chay(da_nghe, tong) + "]", thoi_luong(tong))`,
};

const CHIA_TIEN: DuAnNho = {
  id: 'chia-tien-tra-sua',
  ten: 'Chia tiền trà sữa',
  phienBan: 1,
  soThich: 'cafe',
  phut: 10,
  sanPham: 'Máy chia tiền cho cả nhóm: mỗi người góp bao nhiêu, còn thừa bao nhiêu',
  chuyen: 'Hàm này tính mỗi người góp bao nhiêu nghìn đồng. Có lúc cả nhóm góp xong vẫn thiếu tiền trả quán. Tìm một lần như thế.',
  o: [{ nhan: 'Hoá đơn (nghìn đồng)', san: '120', kieu: 'so' }, { nhan: 'Số người', san: '4', kieu: 'so' }],
  can: ['PY05', 'PY09', 'PY16'],
  ham: [
    {
      ten: 'phan_moi_nguoi',
      viec: 'Tính mỗi người góp bao nhiêu nghìn đồng.',
      luat: ['Ai cũng góp như nhau, tính tròn nghìn.', 'Góp xong phải đủ trả quán, và không góp thừa hơn mức cần: 100 nghìn chia 3 người thì mỗi người `34`.'],
      coSan: `def phan_moi_nguoi(tong, so_nguoi):
    return tong // so_nguoi`,
      mau: `def phan_moi_nguoi(tong, so_nguoi):
    if not isinstance(tong, int) or not isinstance(so_nguoi, int) or not 0 <= tong <= 10000 or not 1 <= so_nguoi <= 50:
        raise ValueError("Hoá đơn từ 0 tới 10000 nghìn đồng, nhóm từ 1 tới 50 người.")
    return (tong + so_nguoi - 1) // so_nguoi`,
      cachViet: `def phan_moi_nguoi(tong, so_nguoi):
    phan = tong // so_nguoi
    if tong % so_nguoi != 0:
        phan = phan + 1
    return phan`,
      bai: 'PY05',
      neo: [['[120, 4]', '30'], ['[100, 3]', '34'], ['[1, 2]', '1'], ['[0, 5]', '0'], ['[121, 4]', '31']],
      goi: ['phan_moi_nguoi(120, 4)', 'phan_moi_nguoi(100, 3)', 'phan_moi_nguoi(85, 1)'],
      goiY: [
        '`//` luôn làm tròn xuống. Chia hết thì vừa đủ, còn khi chia dư thì phần dư chưa ai trả.',
        'Kiểm phần dư bằng `tong % so_nguoi`. Khác 0 thì mỗi người phải góp thêm 1 nghìn.',
      ],
    },
    {
      ten: 'tien_thua',
      viec: 'Tính số nghìn đồng còn thừa sau khi cả nhóm góp và trả quán.',
      luat: ['100 nghìn chia 3 người: góp 34 mỗi người, được 102, thừa `2`.'],
      coSan: `def tien_thua(tong, so_nguoi):
    # viết tiếp ở đây
    return 0`,
      mau: `def tien_thua(tong, so_nguoi):
    if not isinstance(tong, int) or not isinstance(so_nguoi, int) or not 0 <= tong <= 10000 or not 1 <= so_nguoi <= 50:
        raise ValueError("Hoá đơn từ 0 tới 10000 nghìn đồng, nhóm từ 1 tới 50 người.")
    return -tong % so_nguoi`,
      cachViet: `def tien_thua(tong, so_nguoi):
    gop_duoc = phan_moi_nguoi(tong, so_nguoi) * so_nguoi
    return gop_duoc - tong`,
      bai: 'PY16',
      neo: [['[100, 3]', '2'], ['[120, 4]', '0'], ['[1, 2]', '1'], ['[121, 4]', '3'], ['[0, 5]', '0']],
      goi: ['tien_thua(100, 3)', 'tien_thua(120, 4)', 'tien_thua(121, 4)'],
      goiY: [
        'Bạn đã có hàm tính phần của mỗi người. Gọi lại nó thay vì tính từ đầu.',
        'Cả nhóm góp được `phan_moi_nguoi(tong, so_nguoi) * so_nguoi`. Trừ đi tiền hoá đơn là ra phần thừa.',
      ],
    },
  ],
  chuongTrinh: `tong = int(input("Hoá đơn bao nhiêu nghìn đồng? "))
so_nguoi = int(input("Nhóm có mấy người? "))

print("Mỗi người góp", phan_moi_nguoi(tong, so_nguoi), "nghìn")
print("Còn thừa", tien_thua(tong, so_nguoi), "nghìn")`,
};

const DIEM_MUA_GIAI: DuAnNho = {
  id: 'diem-mua-giai',
  ten: 'Điểm mùa giải',
  phienBan: 1,
  soThich: 'football',
  phut: 12,
  sanPham: 'Bảng điểm của đội bạn: gõ tỉ số từng trận, ra điểm và hiệu số',
  chuyen: 'Hàm này cộng điểm cho một đội bóng qua các trận: thắng 3 điểm, hoà 1 điểm, thua 0 điểm. Có mùa giải nó tính thiếu. Tìm một mùa như thế.',
  o: [{ nhan: 'Các tỉ số, đội mình viết trước', san: '2-1, 3-0', kieu: 'tran' }],
  can: ['PY09', 'PY11', 'PY14', 'PY16'],
  ham: [
    {
      ten: 'diem_mua_giai',
      viec: 'Cộng điểm của đội mình qua các trận.',
      luat: ['Thắng 3 điểm, hoà 1 điểm, thua 0 điểm.', 'Mỗi trận là một cặp (bàn mình ghi, bàn mình thua). Chưa đá trận nào thì `0` điểm.'],
      coSan: `def diem_mua_giai(cac_tran):
    diem = 0
    for ghi, thua in cac_tran:
        if ghi > thua:
            diem = diem + 3
    return diem`,
      mau: `def _hop_le(cac_tran):
    if not isinstance(cac_tran, list) or len(cac_tran) > 60:
        raise ValueError("Mỗi mùa tối đa 60 trận.")
    for t in cac_tran:
        if not isinstance(t, tuple) or len(t) != 2 or not all(isinstance(x, int) and 0 <= x <= 30 for x in t):
            raise ValueError("Mỗi trận là hai số bàn thắng, từ 0 tới 30.")

def diem_mua_giai(cac_tran):
    _hop_le(cac_tran)
    return sum(3 if a > b else 1 if a == b else 0 for a, b in cac_tran)`,
      cachViet: `def diem_mua_giai(cac_tran):
    diem = 0
    for ghi, thua in cac_tran:
        if ghi > thua:
            diem = diem + 3
        elif ghi == thua:
            diem = diem + 1
    return diem`,
      bai: 'PY09',
      neo: [['[[(2, 1), (3, 0)]]', '6'], ['[[(1, 1)]]', '1'], ['[[(0, 2)]]', '0'], ['[[]]', '0'], ['[[(2, 1), (0, 0), (1, 3), (2, 2)]]', '5']],
      goi: ['diem_mua_giai([(2, 1), (3, 0)])', 'diem_mua_giai([(1, 1), (0, 2)])', 'diem_mua_giai([(4, 2)])'],
      goiY: [
        'Vòng lặp đi qua đủ mọi trận. Nhưng trong ba kết quả thắng, hoà, thua, có một kết quả chưa ai cộng điểm.',
        'Thêm một nhánh `elif ghi == thua:` ngay dưới nhánh thắng, và cộng 1 điểm ở đó.',
      ],
    },
    {
      ten: 'hieu_so',
      viec: 'Tính hiệu số: tổng bàn ghi được trừ tổng bàn thua.',
      luat: ['Thắng 2-1 rồi thua 0-3 thì hiệu số là `-2`.', 'Chưa đá trận nào thì `0`.'],
      coSan: `def hieu_so(cac_tran):
    # viết tiếp ở đây
    return 0`,
      mau: `def _hop_le(cac_tran):
    if not isinstance(cac_tran, list) or len(cac_tran) > 60:
        raise ValueError("Mỗi mùa tối đa 60 trận.")
    for t in cac_tran:
        if not isinstance(t, tuple) or len(t) != 2 or not all(isinstance(x, int) and 0 <= x <= 30 for x in t):
            raise ValueError("Mỗi trận là hai số bàn thắng, từ 0 tới 30.")

def hieu_so(cac_tran):
    _hop_le(cac_tran)
    return sum(a - b for a, b in cac_tran)`,
      cachViet: `def hieu_so(cac_tran):
    hieu = 0
    for ghi, thua in cac_tran:
        hieu = hieu + ghi - thua
    return hieu`,
      bai: 'PY14',
      neo: [['[[(2, 1), (0, 3)]]', '-2'], ['[[(3, 0)]]', '3'], ['[[]]', '0'], ['[[(1, 1), (2, 2)]]', '0'], ['[[(0, 4), (5, 0), (1, 0)]]', '2']],
      goi: ['hieu_so([(2, 1), (0, 3)])', 'hieu_so([(3, 0), (1, 1)])', 'hieu_so([(4, 2)])'],
      goiY: [
        'Giống hàm tính điểm: một biến bắt đầu từ 0, và mỗi trận cộng thêm một ít vào đó.',
        'Trong vòng lặp `for ghi, thua in cac_tran:`, mỗi trận cộng thêm `ghi - thua`. Dòng `return` phải nằm ngoài vòng lặp.',
      ],
    },
  ],
  chuongTrinh: `cac_tran = []
while True:
    chu = input("Tỉ số, đội mình trước (Enter là hết): ")
    if chu == "":
        break
    ghi, thua = chu.split("-")
    cac_tran.append((int(ghi), int(thua)))

print("Số trận:", len(cac_tran))
print("Điểm:", diem_mua_giai(cac_tran))
print("Hiệu số:", hieu_so(cac_tran))`,
};

const NONG_LANH: DuAnNho = {
  id: 'doan-so-nong-lanh',
  ten: 'Đoán số nóng lạnh',
  phienBan: 1,
  soThich: 'game',
  phut: 12,
  sanPham: 'Trò đoán số chơi được ngay: máy giấu một số, bạn đoán, máy báo nóng hay lạnh',
  chuyen: 'Trò này giấu một số từ 1 tới 100. Đoán cách không quá 5 thì máy báo nóng, xa hơn thì báo lạnh. Có lúc nó báo sai. Tìm một lần như thế.',
  o: [{ nhan: 'Số đang giấu', san: '50', kieu: 'so' }, { nhan: 'Bạn đoán', san: '48', kieu: 'so' }],
  can: ['PY05', 'PY09', 'PY10', 'PY14', 'PY16'],
  ham: [
    {
      ten: 'phan_hoi',
      viec: 'Báo cho người chơi biết đoán gần hay xa.',
      luat: ['Đúng số thì `trúng`.', 'Cách không quá 5 thì `nóng`, xa hơn thì `lạnh`. Đoán thừa hay đoán thiếu đều tính như nhau.'],
      coSan: `def phan_hoi(so_giau, doan):
    if doan == so_giau:
        return "trúng"
    if so_giau - doan <= 5:
        return "nóng"
    return "lạnh"`,
      mau: `def phan_hoi(so_giau, doan):
    if not isinstance(so_giau, int) or not isinstance(doan, int) or not 1 <= so_giau <= 100 or not 1 <= doan <= 100:
        raise ValueError("Cả hai số đều từ 1 tới 100.")
    cach = abs(so_giau - doan)
    return "trúng" if cach == 0 else "nóng" if cach <= 5 else "lạnh"`,
      cachViet: `def phan_hoi(so_giau, doan):
    if doan == so_giau:
        return "trúng"
    if abs(so_giau - doan) <= 5:
        return "nóng"
    return "lạnh"`,
      bai: 'PY09',
      neo: [['[50, 48]', "'nóng'"], ['[50, 50]', "'trúng'"], ['[50, 90]', "'lạnh'"], ['[50, 20]', "'lạnh'"], ['[50, 55]', "'nóng'"], ['[50, 56]', "'lạnh'"], ['[50, 45]', "'nóng'"], ['[50, 44]', "'lạnh'"]],
      goi: ['phan_hoi(50, 48)', 'phan_hoi(50, 90)', 'phan_hoi(50, 50)'],
      goiY: [
        'Thử tính `so_giau - doan` khi bạn đoán lớn hơn nhiều so với số giấu. Kết quả là số âm, mà số âm nào cũng nhỏ hơn 5.',
        'Cần khoảng cách, không cần dấu: `abs(so_giau - doan)` luôn ra số không âm.',
      ],
    },
    {
      ten: 'so_luot',
      viec: 'Tìm xem đoán trúng ở lượt thứ mấy.',
      luat: ['Lượt đầu tiên là 1. Số giấu 7, đoán `[3, 9, 7]` thì `3`.', 'Trúng nhiều lần thì lấy lần đầu. Chưa trúng lần nào thì `0`.'],
      coSan: `def so_luot(so_giau, cac_lan):
    # viết tiếp ở đây
    return 0`,
      mau: `def so_luot(so_giau, cac_lan):
    if not isinstance(so_giau, int) or not 1 <= so_giau <= 100:
        raise ValueError("Số giấu từ 1 tới 100.")
    if not isinstance(cac_lan, list) or len(cac_lan) > 50 or not all(isinstance(x, int) and 1 <= x <= 100 for x in cac_lan):
        raise ValueError("Mỗi lần đoán là một số từ 1 tới 100.")
    return cac_lan.index(so_giau) + 1 if so_giau in cac_lan else 0`,
      cachViet: `def so_luot(so_giau, cac_lan):
    luot = 0
    for doan in cac_lan:
        luot = luot + 1
        if doan == so_giau:
            return luot
    return 0`,
      bai: 'PY14',
      neo: [['[7, [3, 9, 7]]', '3'], ['[7, [7]]', '1'], ['[7, [3, 9]]', '0'], ['[7, []]', '0'], ['[7, [1, 7, 7]]', '2'], ['[7, [7, 7, 2]]', '1']],
      goi: ['so_luot(7, [3, 9, 7])', 'so_luot(7, [3, 9])', 'so_luot(50, [50, 20, 50])'],
      goiY: [
        'Đi qua từng lần đoán và đếm lượt. Gặp số giấu lần đầu là biết ngay câu trả lời, không cần đi tiếp.',
        'Để `luot = 0`. Trong `for doan in cac_lan:`, cộng `luot` thêm 1, rồi nếu `doan == so_giau` thì `return luot`. Hết vòng lặp mới `return 0`.',
      ],
    },
  ],
  chuongTrinh: `import random

so_giau = random.randint(1, 100)
cac_lan = []
while True:
    doan = int(input("Bạn đoán số mấy (1 tới 100)? "))
    cac_lan.append(doan)
    print(phan_hoi(so_giau, doan))
    if doan == so_giau:
        break

print("Bạn đoán trúng ở lượt", so_luot(so_giau, cac_lan))`,
};

/** Thứ tự này là thứ tự mặc định khi chưa biết gì về người học. */
export const DU_AN_NHO: readonly DuAnNho[] = [DONG_HO, CHIA_TIEN, DIEM_MUA_GIAI, NONG_LANH];
export const duAnNho = (id: string): DuAnNho | null => DU_AN_NHO.find((d) => d.id === id) ?? null;
