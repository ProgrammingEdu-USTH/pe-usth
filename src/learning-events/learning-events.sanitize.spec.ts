import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { BadRequestException } from '@nestjs/common';

import {
  GIOI_HAN,
  HAN_LUU_NGAY,
  KHOA_CAM_PAYLOAD,
  KIND_LAN_THU,
  LEARNING_EVENT_KINDS,
  RE_UUID_V4,
  TRAN_BYTE_MOI_LO,
  laKindHopLe,
} from './learning-event-kinds';
import {
  catChuoi,
  catGiaTri,
  gioClientHoacNull,
  locLo,
  locSuKien,
  soByte,
} from './learning-events.sanitize';

let demEid = 0;
function eid(): string {
  demEid += 1;
  const h = demEid.toString(16).padStart(12, '0');
  return `00000000-0000-4000-8000-${h}`;
}

function suKienThat(doi: Record<string, unknown> = {}) {
  return {
    eid: eid(),
    kind: 'Submit',
    courseId: 'python_advanced',
    lessonNo: 97,
    screenKey: 's4-sandbox',
    clientAt: new Date().toISOString(),
    payload: {
      env: 'browser',
      passed: false,
      total: 3,
      failed: ['ca 1: bảng rỗng', 'ca 2: thiếu cột'],
      errorType: 'KeyError',
      errorMessage: "KeyError: 'doanh_thu'",
      sameAsPrev: true,
      editsSinceLastRun: 7,
      machineMs: 142,
      attemptNo: 4,
      sincePrevMs: 48_219,
      newSession: false,
    },
    ...doi,
  };
}

describe('danh sách `kind` ĐÓNG, đặt tên theo ProgSnap2', () => {
  it('mười lăm loại, và các tên CHUẨN của ProgSnap2 đúng chính tả của nó', () => {
    expect(LEARNING_EVENT_KINDS).toHaveLength(15);
    expect([...LEARNING_EVENT_KINDS]).toEqual([
      'X-Lesson.Open',
      'X-Lesson.Heartbeat',
      'X-Lesson.Abandon',
      'Run.Test',
      'Submit',
      'X-Repeat.Fail',
      'X-Run.Interrupted',
      'X-Runtime.Failure',
      'Resource.View',
      'X-Quiz.Answer',
      'X-Screen.View',
      'X-Predict.Submit',
      'X-Answer.Reveal',
      'X-Review.Answer',
      'X-IDE.Open',
    ]);
    for (const chuan of ['Run.Test', 'Submit', 'Resource.View']) {
      expect(LEARNING_EVENT_KINDS).toContain(chuan);
    }
    const chuanHoa = new Set<string>(['Run.Test', 'Submit', 'Resource.View']);
    for (const k of LEARNING_EVENT_KINDS) {
      if (!chuanHoa.has(k)) expect(k.startsWith('X-')).toBe(true);
    }
  });

  it('`KIND_LAN_THU` là đúng hai loại đếm thành một lần thử', () => {
    expect([...KIND_LAN_THU]).toEqual(['Run.Test', 'Submit']);
    for (const k of KIND_LAN_THU) expect(LEARNING_EVENT_KINDS).toContain(k);
  });

  it('mọi loại trong danh sách đều qua được bộ lọc', () => {
    for (const kind of LEARNING_EVENT_KINDS) {
      const r = locSuKien(suKienThat({ kind }));
      expect(r.ok).toBe(true);
    }
  });

  it('loại LẠ bị bỏ — ca bắt lỗi của whitelist', () => {
    for (const xau of [
      'Run.Tests',
      'X-Lesson.Opened',
      'RUN.TEST',
      ' Run.Test',
      'Lesson.Open',
      '',
      'drop table learning_events',
    ]) {
      const r = locSuKien(suKienThat({ kind: xau }));
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe('kind_la');
    }
  });

  it('`kind` không phải chuỗi cũng bị bỏ, không ném', () => {
    for (const xau of [undefined, null, 1, {}, ['X-Lesson.Open']]) {
      expect(laKindHopLe(xau)).toBe(false);
      expect(locSuKien(suKienThat({ kind: xau })).ok).toBe(false);
    }
  });
});

describe('`eid` — khoá chống trùng, BẮT BUỘC', () => {
  it('thiếu hoặc sai hình dạng UUID v4 thì BỎ, KHÔNG tự sinh hộ', () => {
    for (const xau of [
      undefined,
      null,
      '',
      'khong-phai-uuid',
      '00000000-0000-0000-0000-000000000000',
      '00000000-0000-4000-0000-000000000000',
      '00000000-0000-4000-8000-00000000000',
      123,
      { eid: 'x' },
    ]) {
      const r = locSuKien(suKienThat({ eid: xau }));
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe('eid_la');
    }
  });

  it('UUID v4 thật thì qua, và được hạ về chữ thường', () => {
    const hoa = '3F2A9B1C-4D5E-4A7B-9C8D-0E1F2A3B4C5D';
    expect(RE_UUID_V4.test(hoa)).toBe(true);
    const r = locSuKien(suKienThat({ eid: hoa }));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.event.eventId).toBe(hoa.toLowerCase());
  });
});

describe('trần payload', () => {
  it('chuỗi dài bị cắt về đúng trần, có dấu … để biết đã cắt', () => {
    const dai = 'x'.repeat(5_000);
    const r = locSuKien(suKienThat({ payload: { errorMessage: dai } }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const v = r.event.payload?.errorMessage as string;
    expect(v).toHaveLength(GIOI_HAN.kyTuChuoi);
    expect(v.endsWith('…')).toBe(true);
  });

  it('mảng bị cắt về đúng số phần tử', () => {
    const nhieu = Array.from({ length: 200 }, (_, i) => `ca ${i}`);
    const r = locSuKien(suKienThat({ payload: { failed: nhieu } }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.event.payload?.failed).toHaveLength(GIOI_HAN.phanTuMang);
  });

  it('phần tử mảng sai hình dạng bị bỏ, mảng vẫn giữ phần còn lại', () => {
    const r = locSuKien(
      suKienThat({
        payload: { failed: ['ca 1', { a: 1 }, 'ca 2', () => 0, 3] },
      }),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.event.payload?.failed).toEqual(['ca 1', 'ca 2', 3]);
  });

  it('object LỒNG bị bỏ khỏi payload — trần số khoá chỉ đếm được một tầng', () => {
    const r = locSuKien(
      suKienThat({
        payload: { passed: false, chiTiet: { a: { b: { c: 1 } } } },
      }),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.event.payload).toEqual({ passed: false });
  });

  it('NaN/Infinity bị bỏ, không biến thành null im lặng', () => {
    const r = locSuKien(
      suKienThat({
        payload: { sincePrevMs: Number.NaN, total: Infinity, attemptNo: 2 },
      }),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.event.payload).toEqual({ attemptNo: 2 });
  });

  it('payload quá nhiều khoá -> BỎ CẢ SỰ KIỆN, không cắt bớt khoá', () => {
    const phinh: Record<string, unknown> = {};
    for (let i = 0; i <= GIOI_HAN.khoaPayload; i++) phinh[`k${i}`] = i;
    const r = locSuKien(suKienThat({ payload: phinh }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe('payload_qua_nhieu_khoa');
  });

  it('đúng trần khoá thì VẪN qua — trần là <=, không phải <', () => {
    const vuaDu: Record<string, unknown> = {};
    for (let i = 0; i < GIOI_HAN.khoaPayload; i++) vuaDu[`k${i}`] = i;
    expect(locSuKien(suKienThat({ payload: vuaDu })).ok).toBe(true);
  });

  it('payload rỗng / không phải object -> null, sự kiện vẫn nhận', () => {
    for (const p of [undefined, null, {}, [], 'x', 7]) {
      const r = locSuKien(suKienThat({ payload: p }));
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.event.payload).toBeNull();
    }
  });

  it('catChuoi/catGiaTri là hàm thuần, gọi trực tiếp cũng đúng', () => {
    expect(catChuoi('abcdef', 4)).toBe('abc…');
    expect(catChuoi('abc', 4)).toBe('abc');
    expect(catGiaTri(null)).toBeNull();
    expect(catGiaTri(true)).toBe(true);
    expect(catGiaTri(() => 0)).toBeUndefined();
    expect(catGiaTri(10n)).toBeUndefined();
  });
});

describe('KHÔNG BAO GIỜ ghi mã nguồn của người học, kể cả dạng HASH', () => {
  it('mọi khoá trong danh sách cấm làm sự kiện bị BỎ', () => {
    for (const khoa of KHOA_CAM_PAYLOAD) {
      const r = locSuKien(
        suKienThat({
          payload: { passed: false, [khoa]: 'df = pd.read_csv("x")' },
        }),
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe('payload_cam');
    }
  });

  it('`codeHash` NẰM TRONG danh sách cấm — ca bắt lỗi của quyết định 2', () => {
    expect(KHOA_CAM_PAYLOAD).toContain('codeHash');
    expect(KHOA_CAM_PAYLOAD).toContain('hash');
    const r = locSuKien(suKienThat({ payload: { codeHash: 'deadbeef' } }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe('payload_cam');
  });

  it('thứ THAY THẾ nó thì được: `sameAsPrev` một bit, `repeatStreak` một số', () => {
    const r = locSuKien(
      suKienThat({
        payload: { sameAsPrev: true, repeatStreak: 3, attemptNo: 5 },
      }),
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.event.payload).toEqual({
        sameAsPrev: true,
        repeatStreak: 3,
        attemptNo: 5,
      });
    }
  });
});

describe('hạn lưu được nói ra ở ĐÚNG MỘT chỗ', () => {
  it('`HAN_LUU_NGAY` là 90 và câu DELETE dẫn về chính nó', () => {
    expect(HAN_LUU_NGAY).toBe(90);
    const sql = readFileSync(
      join(__dirname, '..', '..', 'scripts', 'learning-events', 'truy-van.sql'),
      'utf8',
    );
    expect(sql).toMatch(/DELETE\s+FROM\s+learning_events/i);
    expect(sql).toContain(String(HAN_LUU_NGAY));
  });
});

describe('cột ngoài payload', () => {
  it('`lessonNo` phải là số nguyên dương, chuỗi số KHÔNG được nhận', () => {
    for (const xau of ['12', 12.5, 0, -3, Number.NaN, 1e9, null, {}]) {
      const r = locSuKien(suKienThat({ lessonNo: xau }));
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.event.lessonNo).toBeNull();
    }
    const ok = locSuKien(suKienThat({ lessonNo: 97 }));
    expect(ok.ok && ok.event.lessonNo).toBe(97);
  });

  it('`courseId`/`screenKey` bị cắt theo trần riêng', () => {
    const r = locSuKien(
      suKienThat({
        courseId: 'c'.repeat(500),
        screenKey: 's'.repeat(500),
      }),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.event.courseId).toHaveLength(GIOI_HAN.kyTuCourseId);
    expect(r.event.screenKey).toHaveLength(GIOI_HAN.kyTuScreenKey);
  });

  it('KHÔNG có cột `lesson_code` — nó sẽ luôn NULL, nên lấy bằng JOIN', () => {
    const r = locSuKien(suKienThat({ lessonCode: 'PD13' }));
    expect(r.ok).toBe(true);
    if (r.ok) expect('lessonCode' in r.event).toBe(false);
  });

  it('chuỗi rỗng / chỉ khoảng trắng thành null, không thành ""', () => {
    const r = locSuKien(suKienThat({ courseId: '   ', screenKey: '  ' }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.event.courseId).toBeNull();
    expect(r.event.screenKey).toBeNull();
  });

  it('`clientAt` lệch quá xa giờ máy chủ -> null, SỰ KIỆN VẪN NHẬN', () => {
    const bayGio = Date.UTC(2026, 9, 28);
    expect(gioClientHoacNull('2097-01-01T00:00:00Z', bayGio)).toBeNull();
    expect(gioClientHoacNull('1999-01-01T00:00:00Z', bayGio)).toBeNull();
    expect(gioClientHoacNull('khong-phai-ngay', bayGio)).toBeNull();
    expect(gioClientHoacNull(undefined, bayGio)).toBeNull();
    const gan = new Date(bayGio - 1000).toISOString();
    expect(gioClientHoacNull(gan, bayGio)?.toISOString()).toBe(gan);

    const r = locSuKien(
      suKienThat({ clientAt: '2097-01-01T00:00:00Z' }),
      bayGio,
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.event.clientAt).toBeNull();
  });
});

describe('một sự kiện hỏng KHÔNG được làm mất cả lô', () => {
  it('giữ phần còn lại và đếm số bị bỏ theo lý do', () => {
    const lo = [
      suKienThat(),
      suKienThat({ kind: 'Run.Tests' }),
      suKienThat({ kind: 'X-Lesson.Open', payload: null }),
      null,
      'chuoi',
      suKienThat({ payload: { code: 'print(1)' } }),
      suKienThat({ eid: 'x' }),
      suKienThat({ kind: 'X-Quiz.Answer' }),
    ];
    const r = locLo(lo);
    expect(r.events).toHaveLength(3);
    expect(r.dropped).toBe(5);
    expect(r.reasons).toEqual({
      kind_la: 1,
      khong_phai_object: 2,
      payload_cam: 1,
      eid_la: 1,
    });
  });

  it('lô toàn rác -> 0 sự kiện, KHÔNG ném (client hỏng không được nhận lỗi 400)', () => {
    const r = locLo([null, 1, 'x', {}, []]);
    expect(r.events).toHaveLength(0);
    expect(r.dropped).toBe(5);
  });

  it('payload rỗng -> null, nhưng `eid` vẫn phải có', () => {
    const r = locLo([{ eid: eid(), kind: 'X-Lesson.Heartbeat' }]);
    expect(r.events).toHaveLength(1);
    expect(r.events[0].payload).toBeNull();
    expect(r.events[0].courseId).toBeNull();
  });

  it('lô rỗng là hợp lệ', () => {
    expect(locLo([])).toEqual({ events: [], dropped: 0, reasons: {} });
  });
});

describe('lô QUÁ LỚN thì ném, không cắt bớt im lặng', () => {
  it('vượt trần -> BadRequestException kèm cả hai con số', () => {
    const qua = Array.from({ length: GIOI_HAN.suKienMoiLo + 1 }, () =>
      suKienThat(),
    );
    expect(() => locLo(qua)).toThrow(BadRequestException);
    expect(() => locLo(qua)).toThrow(String(GIOI_HAN.suKienMoiLo));
    expect(() => locLo(qua)).toThrow(String(GIOI_HAN.suKienMoiLo + 1));
  });

  it('đúng trần thì qua — trần là <=, không phải <', () => {
    const vuaDu = Array.from({ length: GIOI_HAN.suKienMoiLo }, () =>
      suKienThat(),
    );
    expect(locLo(vuaDu).events).toHaveLength(GIOI_HAN.suKienMoiLo);
  });

  it('`events` không phải mảng -> ném, không coi như lô rỗng', () => {
    for (const xau of [undefined, null, {}, 'x', 7]) {
      expect(() => locLo(xau)).toThrow(BadRequestException);
    }
  });

  it('lô ít sự kiện nhưng NẶNG cũng bị chặn — trần thứ hai, khác trần số lượng', () => {
    const nang = {
      eid: eid(),
      kind: 'Submit',
      payload: Object.fromEntries(
        Array.from({ length: GIOI_HAN.khoaPayload }, (_, i) => [
          `k${i}`,
          'đ'.repeat(500),
        ]),
      ),
    };
    const lo = Array.from({ length: 20 }, () => ({ ...nang, eid: eid() }));
    expect(soByte(lo)).toBeGreaterThan(TRAN_BYTE_MOI_LO);
    expect(lo.length).toBeLessThanOrEqual(GIOI_HAN.suKienMoiLo);
    expect(() => locLo(lo)).toThrow(BadRequestException);
    expect(() => locLo(lo)).toThrow(/byte/);
  });

  it('`soByte` đếm BYTE UTF-8, không đếm ký tự UTF-16', () => {
    expect(soByte('abc')).toBe(5);
    expect(soByte('đ')).toBe(4);
  });
});
