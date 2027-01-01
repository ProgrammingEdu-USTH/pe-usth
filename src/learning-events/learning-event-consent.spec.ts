import {
  canHoiLai,
  conHieuLuc,
  dauAnPhamVi,
  PHIEN_BAN_DONG_Y,
} from './learning-event-consent';

describe('conHieuLuc', () => {
  it('chưa có bản ghi nào -> KHÔNG được ghi', () => {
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
    expect(conHieuLuc({ granted: true, version: '2026-01-01' })).toBe(false);
  });

  it('không tương thích ngược theo CẢ HAI chiều — kể cả phiên bản MỚI HƠN', () => {
    expect(conHieuLuc({ granted: true, version: '2099-12-31' })).toBe(false);
  });
});

describe('canHoiLai', () => {
  it('chưa hỏi bao giờ -> hỏi', () => {
    expect(canHoiLai(null)).toBe(true);
  });

  it('đã TỪ CHỐI ở phiên bản này -> KHÔNG hỏi lại', () => {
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
    expect(canHoiLai({ granted: false, version: '2026-01-01' })).toBe(true);
    expect(canHoiLai({ granted: true, version: '2026-01-01' })).toBe(true);
  });
});

describe('dauAnPhamVi', () => {
  it('KHÔNG đổi khi chỉ đổi thứ tự khai', () => {
    expect(dauAnPhamVi()).toBe(dauAnPhamVi());
    expect(dauAnPhamVi()).toMatch(/^15loai\/90ngay\/Resource\.View,/);
  });

  it('GHIM: đổi phạm vi thu thập mà quên đổi PHIEN_BAN_DONG_Y là ĐỎ ở đây', () => {
    expect(dauAnPhamVi()).toBe(
      '15loai/90ngay/Resource.View,Run.Test,Submit,X-Answer.Reveal,' +
        'X-IDE.Open,X-Lesson.Abandon,X-Lesson.Heartbeat,X-Lesson.Open,' +
        'X-Predict.Submit,X-Quiz.Answer,X-Repeat.Fail,X-Review.Answer,' +
        'X-Run.Interrupted,X-Runtime.Failure,X-Screen.View',
    );
    expect(PHIEN_BAN_DONG_Y).toBe('2026-11-19');
  });

  it('phiên bản có dạng ngày, không phải v1/v2', () => {
    expect(PHIEN_BAN_DONG_Y).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
