import {
  bamCau,
  Cau,
  chamCau,
  chuanHoaKetQua,
  kiemCau,
  kiemCauTraLoi,
  tongHop,
} from './cham';

/**
 * Luật chấm thuần của bài chẩn đoán T-11. Mọi câu ở đây là ĐỀ GIẢ dựng cho test, không phải câu của kho
 * đánh giá (kho đó không nằm trong repo).
 */

const MCQ: Cau = {
  kind: 'mcq',
  prompt: { question: 'x = 3\nIn ra gì?', options: ['3', 'x', 'Lỗi'] },
  answer: { correct: 0 },
};
const TRACE: Cau = {
  kind: 'trace',
  prompt: {
    question: 'Đoạn này in ra gì?',
    code: 'for i in range(2):\n    print(i, i * 2)',
  },
  answer: { accept: ['0 0\n1 2'] },
};
const PARSONS: Cau = {
  kind: 'parsons',
  prompt: {
    question: 'Xếp lại để in tổng',
    lines: [
      { id: 'c', text: 'print(t)' },
      { id: 'a', text: 't = 0' },
      { id: 'b', text: 'for x in xs: t += x' },
    ],
  },
  answer: { order: ['a', 'b', 'c'] },
};

describe('kiemCau — đề hỏng bị từ chối trước khi tới người học', () => {
  it('ba câu mẫu hợp lệ', () => {
    for (const c of [MCQ, TRACE, PARSONS]) expect(kiemCau(c)).toEqual([]);
  });

  it('khoá đáp án nằm trong prompt, ở bất kỳ độ sâu nào, là lỗi', () => {
    expect(
      kiemCau({ ...MCQ, prompt: { ...MCQ.prompt, correct: 0 } }).join(),
    ).toMatch(/khoá đáp án/);
    const sau = { ...TRACE.prompt, meta: [{ ghiChu: { accept: ['0 0'] } }] };
    expect(kiemCau({ ...TRACE, prompt: sau }).join()).toMatch(
      /prompt\.meta\[0\]\.ghiChu\.accept/,
    );
  });

  it('mcq trỏ ra ngoài phương án, parsons chưa xáo, parsons đáp án không phải hoán vị, loại chưa chấm được', () => {
    expect(kiemCau({ ...MCQ, answer: { correct: 3 } })).toHaveLength(1);
    expect(
      kiemCau({ ...PARSONS, answer: { order: ['c', 'a', 'b'] } }).join(),
    ).toMatch(/chưa được xáo/);
    expect(
      kiemCau({ ...PARSONS, answer: { order: ['a', 'b', 'b'] } }).join(),
    ).toMatch(/hoán vị/);
    expect(
      kiemCau({
        kind: 'code',
        prompt: { question: 'Viết hàm' },
        answer: {},
      }).join(),
    ).toMatch(/chưa chấm được/);
    expect(kiemCau({ ...TRACE, answer: { accept: ['  \n'] } }).join()).toMatch(
      /rỗng/,
    );
  });
});

describe('chamCau — bốn trạng thái, bỏ qua không phải sai', () => {
  it.each([
    ['mcq không gửi', MCQ, undefined],
    ['mcq null', MCQ, null],
    ['trace chuỗi rỗng', TRACE, ''],
    ['trace chỉ có khoảng trắng và xuống dòng', TRACE, '  \r\n \n'],
    ['parsons danh sách rỗng', PARSONS, []],
  ])('%s → skipped', (_t, c, given) => {
    expect(chamCau(c, given).outcome).toBe('skipped');
  });

  it('trả lời sai → incorrect, đúng → correct', () => {
    expect(chamCau(MCQ, 1)).toEqual({ outcome: 'incorrect', num: 0, den: 1 });
    expect(chamCau(MCQ, 0)).toEqual({ outcome: 'correct', num: 1, den: 1 });
    expect(chamCau(TRACE, '0 0\n1 1').outcome).toBe('incorrect');
  });

  it('trace bỏ qua CRLF và khoảng trắng CUỐI dòng, nhưng không bỏ qua khoảng trắng GIỮA dòng hay hoa/thường', () => {
    expect(chamCau(TRACE, '\r\n0 0  \r\n1 2\t\r\n\r\n').outcome).toBe(
      'correct',
    );
    expect(chamCau(TRACE, '0  0\n1 2').outcome).toBe('incorrect');
    expect(chuanHoaKetQua('A\n')).not.toBe(chuanHoaKetQua('a'));
  });

  it('parsons tính điểm từng phần theo số dòng đúng vị trí', () => {
    expect(chamCau(PARSONS, ['a', 'b', 'c'])).toEqual({
      outcome: 'correct',
      num: 3,
      den: 3,
    });
    expect(chamCau(PARSONS, ['a', 'c', 'b'])).toEqual({
      outcome: 'partial',
      num: 1,
      den: 3,
    });
    expect(chamCau(PARSONS, ['b', 'c', 'a'])).toEqual({
      outcome: 'incorrect',
      num: 0,
      den: 3,
    });
  });
});

describe('kiemCauTraLoi — sai hình dạng là lỗi request, và lời báo không lặp lại thứ người gửi', () => {
  it.each([
    ['mcq ngoài phạm vi', MCQ, 7],
    ['mcq không phải số nguyên', MCQ, 0.5],
    ['mcq là chữ', MCQ, '0'],
    ['trace không phải chữ', TRACE, 12],
    ['trace quá dài', TRACE, 'x'.repeat(2001)],
    ['parsons trùng dòng', PARSONS, ['a', 'a', 'b']],
    ['parsons thiếu dòng', PARSONS, ['a', 'b']],
    ['parsons dòng lạ', PARSONS, ['a', 'b', '<script>']],
  ])('%s', (_t, c, given) => {
    const loi = kiemCauTraLoi(c, given);
    expect(loi).not.toBeNull();
    expect(loi).not.toContain('<script>');
    expect(loi).not.toContain('xxxx');
  });

  it('câu bỏ qua và câu trả lời hợp lệ đi qua', () => {
    expect(kiemCauTraLoi(MCQ, undefined)).toBeNull();
    expect(kiemCauTraLoi(PARSONS, [])).toBeNull();
    expect(kiemCauTraLoi(PARSONS, ['c', 'b', 'a'])).toBeNull();
  });
});

describe('tongHop — kết quả theo chiều, không điểm tổng', () => {
  it('đếm từng trạng thái theo chiều, kê chiều chưa đo, không có khoá điểm tổng hay xếp hạng', () => {
    const kq = tongHop(
      [
        { itemKey: 'q1', dimension: 'doc_code' },
        { itemKey: 'q2', dimension: 'doc_code' },
        { itemKey: 'q3', dimension: 'giai_quyet' },
        { itemKey: 'q4', dimension: 'giai_quyet' },
      ],
      new Map([
        ['q1', { outcome: 'correct' as const, num: 1, den: 1 }],
        ['q2', { outcome: 'skipped' as const, num: 0, den: 1 }],
        ['q3', { outcome: 'partial' as const, num: 1, den: 3 }],
        // q4 không có điểm → coi như bỏ qua, KHÔNG coi là sai
      ]),
    );
    expect(kq.nature).toBe('tham_khao');
    expect(kq.dimensions).toEqual([
      expect.objectContaining({
        dimension: 'doc_code',
        available: 2,
        attempted: 1,
        correct: 1,
        skipped: 1,
        incorrect: 0,
      }),
      expect.objectContaining({
        dimension: 'giai_quyet',
        available: 2,
        attempted: 1,
        partial: 1,
        skipped: 1,
        incorrect: 0,
      }),
    ]);
    expect(kq.notMeasured.map((d) => d.dimension)).toEqual([
      'viet_code',
      'debug',
      'chuyen_giao',
    ]);
    const json = JSON.stringify(kq);
    expect(json).not.toMatch(/"(score|total|rank|percent)"/);
  });

  it('bamCau đổi khi nội dung đổi, giữ nguyên khi không đổi', () => {
    expect(bamCau(MCQ)).toBe(bamCau({ ...MCQ }));
    expect(bamCau(MCQ)).not.toBe(bamCau({ ...MCQ, answer: { correct: 1 } }));
    expect(bamCau(MCQ)).toMatch(/^[0-9a-f]{64}$/);
  });
});
