import { kiemTepDe } from './nap-de';

/** Kiểm tệp đề trước khi nạp. ĐỀ GIẢ, không phải kho đánh giá. */

const hopLe = () => ({
  form: 'A',
  version: 1,
  title: 'Đề giả A',
  minutes: 40,
  rubricVersion: 'rb-test-1',
  items: [
    {
      itemKey: 'A01',
      kind: 'mcq',
      dimension: 'doc_code',
      skill: 'bien',
      difficulty: 1,
      prompt: { question: 'In ra gì?', options: ['1', '2'] },
      answer: { correct: 1 },
    },
    {
      itemKey: 'A02',
      kind: 'trace',
      dimension: 'doc_code',
      skill: 'vong-lap',
      difficulty: 2,
      prompt: { question: 'In ra gì?', code: 'print(1)' },
      answer: { accept: ['DAP_AN_BI_MAT'] },
    },
  ],
});

describe('kiemTepDe', () => {
  it('tệp hợp lệ: vị trí theo thứ tự trong tệp, có hash 64 ký tự', () => {
    const kq = kiemTepDe(hopLe());
    if (!('de' in kq)) throw new Error(kq.loi.join('; '));
    expect(kq.de.items.map((c) => [c.itemKey, c.position])).toEqual([
      ['A01', 1],
      ['A02', 2],
    ]);
    expect(kq.de.items[0].contentHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('trùng mã câu, chiều lạ, loại câu chưa chấm được và đáp án lọt vào đề đều bị từ chối', () => {
    const t = hopLe();
    t.items[1].itemKey = 'A01';
    (t.items[0] as Record<string, unknown>).dimension = 'iq';
    (t.items[0].prompt as Record<string, unknown>).correct = 1;
    const kq = kiemTepDe({
      ...t,
      items: [...t.items, { ...t.items[1], itemKey: 'A03', kind: 'code' }],
    });
    expect('loi' in kq).toBe(true);
    const loi = 'loi' in kq ? kq.loi.join('\n') : '';
    expect(loi).toMatch(/trùng itemKey/);
    expect(loi).toMatch(/dimension/);
    expect(loi).toMatch(/khoá đáp án/);
    expect(loi).toMatch(/chưa chấm được/);
  });

  it('lời báo lỗi không in nội dung câu hay đáp án', () => {
    const t = hopLe();
    t.items[1].kind = 'mcq';
    const kq = kiemTepDe(t);
    expect('loi' in kq).toBe(true);
    expect(JSON.stringify(kq)).not.toContain('DAP_AN_BI_MAT');
    expect(JSON.stringify(kq)).not.toContain('In ra gì?');
  });

  it('thiếu trường cấp đề → lỗi theo từng trường', () => {
    const kq = kiemTepDe({ form: '../x', version: 0, items: [] });
    expect('loi' in kq ? kq.loi.length : 0).toBeGreaterThanOrEqual(4);
  });
});
