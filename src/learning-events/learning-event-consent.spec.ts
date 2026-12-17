import {
  canHoiLai,
  conHieuLuc,
  dauAnPhamVi,
  dongYChoNhatKy,
  nenHoiLaiNhatKy,
  PHIEN_BAN_DONG_Y,
  PHIEN_BAN_WEB_VITALS,
} from './learning-event-consent';

/**
 * SỰ ĐỒNG Ý — phần logic thuần.
 *
 * Ca quan trọng nhất ở đây KHÔNG phải một trong các ca `conHieuLuc`, mà là ca
 * GHIM CẶP (phiên bản, dấu ấn phạm vi) ở cuối file. Lý do: ba ca đầu kiểm một
 * hàm ba dòng, còn ca ghim kiểm một thứ không có hàm nào kiểm được — rằng người
 * sắp mở rộng phạm vi thu thập PHẢI đi qua việc đổi phiên bản đồng ý.
 *
 * Không có ca đó thì chuỗi lỗi là: ai đó thêm `kind` thứ 11 (hoặc nâng
 * `HAN_LUU_NGAY` lên 365), `PHIEN_BAN_DONG_Y` không đổi, mọi hàng trong
 * `learning_event_consents` vẫn `granted = true` và khớp phiên bản, `conHieuLuc`
 * trả về true, lớp ghi tiếp tục chạy — và dự án thu thập một loại dữ liệu chưa
 * ai đồng ý cho. Không ngoại lệ nào được ném, không log nào đỏ.
 */

describe('conHieuLuc', () => {
  it('chưa có bản ghi nào -> KHÔNG được ghi', () => {
    // `null` là người học chưa bao giờ được hỏi. Điều 9(4) của Luật 91/2025 nói
    // "sự im lặng hoặc không phản hồi không được coi là sự đồng ý", nên mặc
    // định phải là KHÔNG — và nó phải là mặc định của HÀM, không phải một nhánh
    // mà người gọi nhớ kiểm.
    expect(conHieuLuc(null)).toBe(false);
  });

  it('đã từ chối -> KHÔNG được ghi', () => {
    expect(conHieuLuc({ granted: false, version: PHIEN_BAN_DONG_Y })).toBe(
      false,
    );
  });

  it('đồng ý ĐÚNG phiên bản hiện hành -> được ghi', () => {
    expect(conHieuLuc({ granted: true, version: PHIEN_BAN_DONG_Y })).toBe(true);
  });

  it('đồng ý với phiên bản KHÁC -> KHÔNG được ghi, dù granted = true', () => {
    // Đây là cả lý do cột `version` tồn tại. Người này đã bấm đồng ý thật, với
    // một bản mô tả thật — chỉ là bản mô tả ĐÓ, không phải bản hiện hành.
    expect(conHieuLuc({ granted: true, version: '2026-01-01' })).toBe(false);
  });

  it('không tương thích ngược theo CẢ HAI chiều — kể cả phiên bản MỚI HƠN', () => {
    // Nghe lạ nhưng đúng: một hàng mang phiên bản mà mã này không biết nghĩa là
    // DB đã được một bản deploy khác ghi vào. Coi nó là hợp lệ là tin một bản
    // mô tả mình chưa đọc. Hướng lệch ở đây không đối xứng — hỏi lại thì bất
    // tiện, còn thu thập sai thì không sửa được vì dữ liệu đã nằm trong DB.
    expect(conHieuLuc({ granted: true, version: '2099-12-31' })).toBe(false);
  });
});

describe('canHoiLai', () => {
  it('chưa hỏi bao giờ -> hỏi', () => {
    expect(canHoiLai(null)).toBe(true);
  });

  it('đã TỪ CHỐI ở phiên bản này -> KHÔNG hỏi lại', () => {
    // Tách khỏi `conHieuLuc` chính là vì ca này: "không được ghi" KHÔNG đồng
    // nghĩa "phải hỏi". Hiện lại hộp mỗi lần mở bài là ép đồng ý bằng sự mệt
    // mỏi, và một sự đồng ý lấy được như thế thì không còn là tự nguyện — tức
    // nó không phải sự đồng ý theo nghĩa của luật.
    expect(canHoiLai({ granted: false, version: PHIEN_BAN_DONG_Y })).toBe(
      false,
    );
    expect(conHieuLuc({ granted: false, version: PHIEN_BAN_DONG_Y })).toBe(
      false,
    );
  });

  it('đã ĐỒNG Ý ở phiên bản này -> KHÔNG hỏi lại', () => {
    expect(canHoiLai({ granted: true, version: PHIEN_BAN_DONG_Y })).toBe(false);
  });

  it('phiên bản đã đổi -> hỏi lại CẢ người đã từ chối', () => {
    // Bản mô tả đã khác, nên câu trả lời cũ không phải câu trả lời cho câu hỏi
    // mới. Đây là nửa thứ hai của luật phiên bản: nửa đầu tắt lớp ghi, nửa này
    // mở lại đường để người học trả lời.
    expect(canHoiLai({ granted: false, version: '2026-01-01' })).toBe(true);
    expect(canHoiLai({ granted: true, version: '2026-01-01' })).toBe(true);
  });
});

describe('dauAnPhamVi', () => {
  it('KHÔNG đổi khi chỉ đổi thứ tự khai', () => {
    // Dấu ấn tính trên danh sách ĐÃ SẮP, có lý do: đổi thứ tự khai trong
    // LEARNING_EVENT_KINDS không đổi phạm vi thu thập, nên nó không được làm
    // mọi người học phải đồng ý lại. Ca này khoá tính chất đó bằng cách gọi hai
    // lần — nếu ai bỏ `.sort()` thì ca GHIM ở dưới sẽ đỏ ngay khi danh sách
    // được sắp lại, một kiểu đỏ oan rất khó hiểu.
    expect(dauAnPhamVi()).toBe(dauAnPhamVi());
    expect(dauAnPhamVi()).toMatch(/^15loai\/90ngay\/Resource\.View,/);
  });

  it('GHIM: đổi phạm vi thu thập mà quên đổi PHIEN_BAN_DONG_Y là ĐỎ ở đây', () => {
    // ĐỌC TRƯỚC KHI SỬA. Ca này đỏ nghĩa là phạm vi thu thập vừa đổi — thêm/bớt
    // một `kind`, hoặc đổi `HAN_LUU_NGAY`. Việc phải làm KHÔNG phải cập nhật
    // chuỗi dưới đây cho khớp, mà là:
    //   1. đổi `PHIEN_BAN_DONG_Y` sang ngày hôm nay;
    //   2. sửa BẢN MÔ TẢ mà người học đọc (`ConsentBanner.tsx`) cho đúng phạm
    //      vi mới — nếu không thì hộp nói một chuyện và hệ thống làm chuyện khác;
    //   3. RỒI cập nhật hai chuỗi dưới đây.
    // Bỏ qua bước 2 là chuyện ca test này không bắt được, nên nó phải nằm ở đây
    // dưới dạng một câu dặn.
    //
    // Cập nhật cả hai cùng lúc là có chủ đích: chúng là một CẶP, và ghim một cái
    // thì không chứng minh được gì.
    expect(dauAnPhamVi()).toBe(
      '15loai/90ngay/Resource.View,Run.Test,Submit,X-Answer.Reveal,' +
        'X-IDE.Open,X-Lesson.Abandon,X-Lesson.Heartbeat,X-Lesson.Open,' +
        'X-Predict.Submit,X-Quiz.Answer,X-Repeat.Fail,X-Review.Answer,' +
        'X-Run.Interrupted,X-Runtime.Failure,X-Screen.View',
    );
    expect(PHIEN_BAN_DONG_Y).toBe('2026-11-19');
  });

  it('phiên bản có dạng ngày, không phải v1/v2', () => {
    // Khi đọc một hàng trong DB sáu tháng sau, "2026-10-28" nói ngay bản mô tả
    // nào; "v3" thì phải đi tra. Ca này giữ quy ước đó khỏi trôi.
    expect(PHIEN_BAN_DONG_Y).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

/**
 * PHIEN_BAN_WEB_VITALS (issue #9) — phiên bản MỞ RỘNG, chứa trọn phạm vi của
 * PHIEN_BAN_DONG_Y cộng thêm đo hiệu năng. Hai hàm `dongYChoNhatKy`/
 * `nenHoiLaiNhatKy` là nơi gộp đó xảy ra; `conHieuLuc`/`canHoiLai` tự thân
 * KHÔNG biết gì về phiên bản thứ hai (vẫn so `===` một phiên bản duy nhất,
 * đúng như trước đây) — cố ý, để không phải sửa hai hàm nền tảng đó mỗi lần
 * có thêm một phạm vi mở rộng mới trong tương lai.
 */
describe('PHIEN_BAN_WEB_VITALS', () => {
  it('cũng theo dạng ngày, và khác PHIEN_BAN_DONG_Y', () => {
    expect(PHIEN_BAN_WEB_VITALS).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(PHIEN_BAN_WEB_VITALS).not.toBe(PHIEN_BAN_DONG_Y);
  });
});

describe('dongYChoNhatKy', () => {
  it('chưa hỏi, hoặc đã từ chối -> KHÔNG được ghi (giống conHieuLuc)', () => {
    expect(dongYChoNhatKy(null)).toBe(false);
    expect(dongYChoNhatKy({ granted: false, version: PHIEN_BAN_DONG_Y })).toBe(
      false,
    );
  });

  it('đồng ý PHIEN_BAN_DONG_Y -> được ghi nhật ký (chưa chắc được đo hiệu năng)', () => {
    expect(dongYChoNhatKy({ granted: true, version: PHIEN_BAN_DONG_Y })).toBe(
      true,
    );
  });

  it('GHIM: đồng ý PHIEN_BAN_WEB_VITALS CŨNG được ghi nhật ký — đây là lý do hàm này tồn tại', () => {
    // Nếu ai lỡ thay lời gọi trong learning-events.service.ts bằng
    // `conHieuLuc(ban)` (mặc định PHIEN_BAN_DONG_Y) thì ca này đỏ: một người
    // vừa đồng ý CẢ đo hiệu năng sẽ bị COI LÀ CHƯA ĐỒNG Ý GHI NHẬT KÝ, vì hàng
    // mới nhất của họ mang phiên bản v2, không khớp `===` phiên bản v1 mặc
    // định — tức đồng ý RỘNG HƠN lại bị hiểu thành ít quyền hơn.
    expect(
      dongYChoNhatKy({ granted: true, version: PHIEN_BAN_WEB_VITALS }),
    ).toBe(true);
  });

  it('từ chối ở PHIEN_BAN_WEB_VITALS -> KHÔNG được ghi nhật ký (rút CẢ HAI)', () => {
    expect(
      dongYChoNhatKy({ granted: false, version: PHIEN_BAN_WEB_VITALS }),
    ).toBe(false);
  });
});

describe('nenHoiLaiNhatKy', () => {
  it('đã quyết ở MỘT trong hai phiên bản (dù đồng ý hay từ chối) -> KHÔNG hỏi lại', () => {
    expect(nenHoiLaiNhatKy({ granted: true, version: PHIEN_BAN_DONG_Y })).toBe(
      false,
    );
    expect(nenHoiLaiNhatKy({ granted: false, version: PHIEN_BAN_DONG_Y })).toBe(
      false,
    );
    expect(
      nenHoiLaiNhatKy({ granted: true, version: PHIEN_BAN_WEB_VITALS }),
    ).toBe(false);
    expect(
      nenHoiLaiNhatKy({ granted: false, version: PHIEN_BAN_WEB_VITALS }),
    ).toBe(false);
  });

  it('chưa hỏi bao giờ, hoặc bản ghi mang một phiên bản lạ -> hỏi', () => {
    expect(nenHoiLaiNhatKy(null)).toBe(true);
    expect(nenHoiLaiNhatKy({ granted: true, version: '2020-01-01' })).toBe(
      true,
    );
  });
});
