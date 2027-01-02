import { readFileSync } from 'fs';
import { join } from 'path';

import {
  bocRacPdf,
  dungVanBanTuToaDo,
  LessonImportService,
  READ_BLOCK_TYPES_EMITTED,
  rutLeKhoiMa,
  type ImportedReadBlock,
  type MauChu,
} from './lesson-import.service';
import {
  planLessonInserts,
  type ExistingLesson,
  type InsertRow,
} from './lesson-insert';
import {
  validateStudioLesson,
  type StudioLesson,
} from './studio-lesson.schema';

const FIXTURES = join(__dirname, '__fixtures__');

const MAU_CHU: MauChu[][] = (() => {
  const goi = JSON.parse(
    readFileSync(join(FIXTURES, 'pdf-mau-chu.json'), 'utf8'),
  ) as {
    fonts: string[];
    trangs: [number, number, number, number, number, string][][];
  };
  return goi.trangs.map((t) =>
    t.map(([x, y, cao, rong, f, chu]) => ({
      x,
      y,
      cao,
      rong,
      font: goi.fonts[f],
      chu,
    })),
  );
})();

const PDF_THO = readFileSync(join(FIXTURES, 'pdf-boc-ra.txt'), 'utf8');

const PDF_PHANG = readFileSync(join(FIXTURES, 'pdf-boc-phang.txt'), 'utf8');

const MD_MAU = readFileSync(
  join(__dirname, '..', '..', 'samples', 'lesson-fstring.md'),
  'utf8',
);

const MOC = '2026-10-29T00:00:00.000Z';

function doc(name: string): string {
  return readFileSync(join(FIXTURES, name), 'utf8');
}

const svc = new LessonImportService();

function parse(name: string) {
  return svc.parseTemplate(doc(name), name, MOC);
}

type LuaChon = { title?: string; detail?: string; correct?: boolean };
type Buoc1 = {
  read?: ImportedReadBlock[][];
  context?: { title?: string; body?: string };
  code?: { filename?: string; source?: string };
  predict?: { question?: string; options?: LuaChon[] };
  explain?: { n?: number; title?: string; body?: string }[];
  misconception?: { title?: string; body?: string };
};
type Buoc2 = {
  mcq?: {
    question?: string;
    correct?: number;
    options?: { text?: string; detail?: string; correct?: boolean }[];
  }[];
  classify?: {
    bins?: { key?: string }[];
    tokens?: { label?: string; bin?: string }[];
  };
  selfExplain?: { prompt?: string; rubric?: unknown[] };
};
type Buoc3 = {
  scaffold?: {
    template?: string;
    slots?: { n?: number; placeholder?: string; answer?: string }[];
    bank?: { label?: string; slot?: number; trap?: string }[];
  };
  counter?: { question?: string; options?: string[]; correct?: string };
};
type Buoc4 = {
  starterCode?: string;
  solutionCode?: string;
  tests?: { name?: string; call?: string; expect?: string }[];
  hints?: unknown[];
  forbid?: string[];
};

const b1 = (l: StudioLesson | null): Buoc1 => l?.step_1 ?? {};
const b2 = (l: StudioLesson | null): Buoc2 => (l?.step_2 ?? {}) as Buoc2;
const b3 = (l: StudioLesson | null): Buoc3 => l?.step_3 ?? {};
const b4 = (l: StudioLesson | null): Buoc4 => l?.step_4 ?? {};

describe('extractText', () => {
  it('đọc .md và .txt nguyên văn UTF-8', async () => {
    const buffer = Buffer.from('# Bài có dấu tiếng Việt\n', 'utf8');
    for (const name of ['a.md', 'a.markdown', 'a.txt']) {
      await expect(
        svc.extractText({ originalname: name, buffer }),
      ).resolves.toContain('# Bài có dấu tiếng Việt');
    }
  });

  it('TỪ CHỐI phần mở rộng không nhận', async () => {
    await expect(
      svc.extractText({
        originalname: 'bai.docx',
        buffer: Buffer.from('x'),
      }),
    ).rejects.toThrow(/\.md, \.txt hoặc \.pdf/);
  });

  it('văn bản PDF đã bóc giữ nguyên heading — đó là phần PDF còn dùng được', () => {
    expect(PDF_THO).toContain('# Định dạng chuỗi với f-string');
    expect(PDF_THO).toContain('## S1 Ngữ cảnh');
    expect(PDF_THO).toContain('### Test');
    expect(PDF_THO).toContain(
      '| `format_scores([])` | `[]` | Danh sách rỗng |',
    );
  });

  it('dọn rác trang: "-- 1 of 2 --" rơi vào GIỮA một khối mã chưa đóng', () => {
    const dong = PDF_PHANG.split('\n');
    const o = dong.findIndex((l) => /^--\s*\d+ of \d+\s*--$/.test(l.trim()));
    expect(o).toBeGreaterThan(0);
    const fenceTruoc = dong
      .slice(0, o)
      .filter((l) => l.trim().startsWith('```')).length;
    expect(fenceTruoc % 2).toBe(1);

    expect(bocRacPdf(PDF_PHANG)).not.toMatch(/--\s*\d+ of \d+\s*--/);
  });

  it('đường theo toạ độ KHÔNG sinh rác phân trang, nhưng vẫn đi qua bocRacPdf', () => {
    expect(PDF_PHANG).toMatch(/--\s*\d+ of \d+\s*--/);
    expect(PDF_THO).not.toMatch(/--\s*\d+ of \d+\s*--/);
    expect(dungVanBanTuToaDo(MAU_CHU).text).toContain(
      '```python\ndef format_scores(rows):',
    );
    expect(PDF_THO).toContain('```python\ndef format_scores(rows):');
  });

  it('bocRacPdf chỉ bỏ dòng phân trang, không bỏ dòng mã có dấu gạch', () => {
    const vao = ['x = 1  # -- chu thich --', '-- 2 of 7 --', 'y = x - 1'];
    expect(bocRacPdf(vao.join('\n')).split('\n')).toEqual([
      'x = 1  # -- chu thich --',
      'y = x - 1',
    ]);
  });
});

describe('parseTemplate — file đúng mẫu', () => {
  it('dựng đủ bốn bước từ bài mẫu THẬT của repo', () => {
    const { lesson, errors, warnings } = parse('bai-day-du.md');
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
    expect(lesson).not.toBeNull();

    const l = lesson!;
    expect(l.schema).toBe('studio-lesson/v1');
    expect(l.title).toBe('Định dạng chuỗi với f-string');
    expect(l.source).toEqual({
      kind: 'markdown',
      filename: 'bai-day-du.md',
      parser: 'template',
      importedAt: MOC,
    });

    const one = b1(l);
    expect(one.context?.body).toContain('CLB lập trình');
    expect(one.code?.source).toContain('print(f"Điểm của {name}');
    expect(one.predict?.question).toContain('khác nhau ở điểm nào?');
    expect(one.predict?.options).toHaveLength(4);
    expect(one.predict?.options?.map((o) => o.correct)).toEqual([
      false,
      true,
      false,
      false,
    ]);
    expect(one.predict?.options?.[1].title).toBe(
      'Dòng f-string làm tròn 2 chữ số',
    );
    expect(one.predict?.options?.[1].detail).toContain('Hậu tố :.2f');
    expect(one.explain).toHaveLength(3);
    expect(one.explain?.[0]).toMatchObject({ n: 1, title: 'Dòng 3' });
    expect(one.misconception?.title).toContain('cách viết ngắn');
    expect(one.misconception?.body).toContain('format spec');

    const two = b2(l);
    expect(two.mcq).toHaveLength(1);
    expect(two.mcq?.[0].correct).toBe(1);
    expect(two.mcq?.[0].options?.[1]).toMatchObject({
      text: '"3.142"',
      correct: true,
    });
    expect(two.classify?.bins?.map((b) => b.key)).toEqual(['fstring', 'older']);
    expect(two.classify?.tokens).toHaveLength(6);
    expect(two.classify?.tokens?.[0]).toEqual({
      label: 'f"{x}"',
      bin: 'fstring',
    });
    expect(two.selfExplain?.rubric).toHaveLength(2);

    const three = b3(l);
    expect(three.scaffold?.template).toContain('{{slot1}}');
    expect(three.scaffold?.slots).toEqual([
      {
        n: 1,
        placeholder: '[Slot 1]',
        answer: 'return f"{name}: {score:.2f} diem"',
      },
    ]);
    expect(three.scaffold?.bank).toHaveLength(3);
    expect(three.scaffold?.bank?.[1].trap).toBe('Bẫy cộng chuỗi');
    expect(three.counter?.correct).toBe('Mai: 8.46 diem');
    expect(three.counter?.options).toHaveLength(3);

    const four = b4(l);
    expect(four.starterCode).toContain('result = []');
    expect(four.solutionCode).toContain('for name, score in rows');
    expect(four.tests).toHaveLength(3);
    expect(four.tests?.[0]).toEqual({
      name: 'Làm tròn 2 chữ số',
      call: 'format_scores([("Mai", 8.4567)])',
      expect: '["Mai: 8.46"]',
    });
    expect(four.hints).toHaveLength(2);
    expect(four.forbid).toEqual(['"%', '.format(']);
  });

  it('kết quả parse QUA ĐƯỢC validateStudioLesson — cửa duy nhất vào DB', () => {
    for (const name of ['bai-day-du.md', 'bai-co-man-doc.md']) {
      const { lesson, errors } = parse(name);
      expect(errors).toEqual([]);
      expect(validateStudioLesson(lesson)).toEqual([]);
    }
  });

  it('dựng màn đọc `step_1.read` thành mảng các MÀN, mỗi màn một mảng khối', () => {
    const { lesson, errors, warnings } = parse('bai-co-man-doc.md');
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);

    const read = b1(lesson).read!;
    expect(read).toHaveLength(3);
    expect(Array.isArray(read[0])).toBe(true);

    const man1 = read[0];
    expect(man1[0]).toMatchObject({ type: 'paragraph' });
    expect(man1[1]).toMatchObject({ type: 'code' });
    expect((man1[1] as { expected?: string }).expected).toContain(
      "['Mai', '8.4']",
    );
    expect(man1).toHaveLength(3);

    const bang = read[1].find((b) => b.type === 'table');
    expect(bang).toMatchObject({
      type: 'table',
      headers: ['Cách đọc', 'Trả về mỗi dòng', 'Dùng khi'],
    });
    expect((bang as { rows: string[][] }).rows).toHaveLength(2);

    const term = read[2].find((b) => b.type === 'terminal');
    expect(term).toMatchObject({ type: 'terminal', code: 'head -3 diem.csv' });
    expect((term as { expected?: string }).expected).toContain('ten,diem');
  });

  it('CHỈ phát ra loại khối mà màn đọc dựng được', () => {
    const { lesson } = parse('bai-co-man-doc.md');
    const read = b1(lesson).read!;
    const loai = new Set(read.flat().map((b) => b.type));
    for (const t of loai) {
      expect(READ_BLOCK_TYPES_EMITTED).toContain(t);
    }
    expect(loai.size).toBeGreaterThanOrEqual(3);
  });

  it('cùng một file + cùng importedAt ⇒ dấu vân tay KHÔNG đổi', () => {
    const a = parse('bai-day-du.md').lesson;
    const b = parse('bai-day-du.md').lesson;
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const c = svc.parseTemplate(
      doc('bai-day-du.md'),
      'bai-day-du.md',
      MOC + '1',
    );
    expect(JSON.stringify(c.lesson)).not.toBe(JSON.stringify(a));
  });

  it('CẢNH BÁO heading `###` lạ thay vì bỏ im lặng', () => {
    const { lesson, errors, warnings } = parse('canh-bao-heading-la.md');
    expect(errors).toEqual([]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('Mở rộng cho người đã biết');
    expect(warnings[0]).toContain('KHÔNG được đưa vào bài');
    expect(b1(lesson).misconception?.body).toContain('-7 % 3');
  });
});

describe('parseTemplate — file sai mẫu phải NÓI RÕ thiếu gì', () => {
  it('tài liệu thường (không có S1..S4 hay Đọc): từ chối và chỉ sang tài liệu mẫu', () => {
    const { lesson, errors } = parse('loi-khong-theo-mau.md');
    expect(lesson).toBeNull();
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('## S1');
    expect(errors[0]).toContain('LESSON-IMPORT-FORMAT.md');
  });

  it('thiếu `# tiêu đề`: báo ĐÚNG chỗ đó, không trả về bài không tên', () => {
    const { lesson, errors } = parse('loi-thieu-tieu-de.md');
    expect(errors.join(' | ')).toContain('Thiếu dòng tiêu đề');
    expect(errors.join(' | ')).toContain('LESSON-IMPORT-FORMAT.md');
    expect(lesson!.title).toBeUndefined();
    expect(validateStudioLesson(lesson).length).toBeGreaterThan(0);
  });

  it('trắc nghiệm không có `[x]`, và trắc nghiệm có HAI `[x]`', () => {
    const { errors } = parse('loi-trac-nghiem-khong-dap-an.md');
    const all = errors.join(' | ');
    expect(all).toContain('chưa đánh dấu đáp án đúng');
    expect(all).toMatch(/có 2 dấu `\[x\]`/);
  });

  it('khung lắp ghép có {{slot2}} mà thiếu dòng `- slot2 = …`', () => {
    const { errors } = parse('loi-slot-thieu-dap-an.md');
    expect(errors.join(' | ')).toContain('{{slot2}}');
    expect(errors.join(' | ')).toContain('- slot2 =');
  });

  it('bảng Test chỉ có dòng tiêu đề: KHÔNG được coi là bài đủ', () => {
    const { errors } = parse('loi-bang-test-rong.md');
    const all = errors.join(' | ');
    expect(all).toContain('không có dòng ca chấm nào');
    expect(all).toContain('step_4.tests');
  });

  it('mã Python mất thụt lề (dấu hiệu văn bản bóc từ PDF)', () => {
    const { errors } = parse('loi-code-mat-thut-le.md');
    const matThutLe = errors.filter((e) => e.includes('MẤT THỤT LỀ'));
    expect(matThutLe).toHaveLength(2);
    expect(matThutLe[0]).toContain('code khởi tạo');
    expect(matThutLe[1]).toContain('lời giải');
    expect(matThutLe[0]).toContain('PDF');
  });

  it('heading `## S5` không im lặng biến mất', () => {
    const { errors } = svc.parseTemplate(
      '# Bài\n\n## S1 Ngữ cảnh\n\nMột đoạn.\n\n## S5 Phần thêm\n\nNội dung.\n',
      'x.md',
      MOC,
    );
    expect(errors.join(' | ')).toContain('chỉ có S1, S2, S3, S4');
  });

  it('`### Bộ nhớ` có JSON hỏng: báo lỗi, KHÔNG bỏ qua màn đó', () => {
    const text = [
      '# Bài',
      '',
      '## S1 Ngữ cảnh',
      '',
      'Một đoạn ngữ cảnh.',
      '',
      '### Bộ nhớ',
      '',
      '```json',
      '{ "stack": [ }',
      '```',
      '',
    ].join('\n');
    const { errors } = svc.parseTemplate(text, 'x.md', MOC);
    expect(errors.join(' | ')).toContain('Bộ nhớ: JSON không đọc được');
  });
});

describe('đường nạp — planLessonInserts nhận bài nhập vào không?', () => {
  const DB: ExistingLesson[] = [{ sortOrder: 1, lessonCode: 'PY01' }];

  const hang = (name: string, code: string, sortOrder: number): InsertRow => ({
    lesson_code: code,
    sort_order: sortOrder,
    content_json: parse(name).lesson,
  });

  it('bài có `## Đọc` đi qua được CẢ SÁU luật của đường tạo bài', () => {
    const { plan, errors } = planLessonInserts(
      [hang('bai-co-man-doc.md', 'IM01', 2)],
      DB,
    );
    expect(errors).toEqual([]);
    expect(plan).toHaveLength(1);
  });

  it('bài CHỈ có S1..S4 cũng qua được luật 6 — nó dựng ra màn, dù không có `read`', () => {
    const { plan, errors } = planLessonInserts(
      [hang('bai-day-du.md', 'IM02', 2)],
      DB,
    );
    expect(errors).toEqual([]);
    expect(plan).toHaveLength(1);
  });
});

function mau(
  p: Partial<MauChu> & { x: number; y: number; chu: string },
): MauChu {
  return {
    cao: 8.25,
    rong: 4.95 * [...p.chu].length,
    font: 'mono',
    ...p,
  };
}

function trangDeuBe(dong: [number, string][], be = 4.95): MauChu[] {
  return dong.map(([cot, chu], i) =>
    mau({ x: 40 + cot * be, y: 800 - i * 9, chu, rong: be * [...chu].length }),
  );
}

describe('dungVanBanTuToaDo — khôi phục thụt lề từ toạ độ', () => {
  it('toạ độ THẬT của samples/lesson-fstring.pdf đo ra một lưới chữ ĐỀU BỀ', () => {
    const ra = dungVanBanTuToaDo(MAU_CHU);
    expect(ra.deuBe).toBe(true);
    expect(ra.doDuoc).toContain('ĐỀU BỀ');
    expect(ra.doDuoc).toMatch(/100\.0% quanh 4\.95\d? pt/);
  });

  it('thân hàm Python về đúng cột 4, KHÔNG về cột 0', () => {
    const { text } = dungVanBanTuToaDo(MAU_CHU);
    expect(text).toContain('def report_line(name, score):\n    {{slot1}}');
    expect(text).toContain('\n    result = []\n');
    expect(text).toContain(
      '\n    return [f"{name}: {score:.2f}" for name, score in rows]\n',
    );
    expect(PDF_PHANG).toContain('\nresult = []\n');
  });

  it('dựng lại được 110/114 dòng của bản .md; 4 dòng lệch đều DÀI hơn bề rộng trang', () => {
    const md = MD_MAU.replace(/\r\n?/g, '\n').split('\n');
    const pdf = new Set(
      rutLeKhoiMa(dungVanBanTuToaDo(MAU_CHU).text).split('\n'),
    );
    const thieu = md.filter((l) => l !== '' && !pdf.has(l));
    expect(thieu).toHaveLength(4);
    for (const l of thieu) expect(l.length).toBeGreaterThan(100);
  });

  it('dựng lại DÒNG TRỐNG từ khoảng cách dòng — markdown cần nó để tách đoạn', () => {
    const { text } = dungVanBanTuToaDo(MAU_CHU);
    expect(text).toContain('```\n\n### Lời giải\n\n```python');
    expect(PDF_THO.split('\n').filter((l) => l === '')).toHaveLength(38);
    expect(PDF_PHANG.split('\n').filter((l) => l === '')).toHaveLength(5);
  });

  it('font TỈ LỆ: nói KHÔNG đo được, thay vì đoán một thụt lề', () => {
    const loan: MauChu[] = [];
    for (let i = 0; i < 60; i++) {
      loan.push(
        mau({
          x: 40 + i * 7,
          y: 800 - (i % 10) * 9,
          chu: 'ab',
          rong: 1 + (i % 19),
          font: 'ti-le',
        }),
      );
    }
    const ra = dungVanBanTuToaDo([loan]);
    expect(ra.deuBe).toBe(false);
    expect(ra.doDuoc).toContain('tỉ lệ');
  });

  it('ít phép đo quá thì KHÔNG kết luận — ba mẩu chữ cùng bề rộng là tình cờ', () => {
    const ra = dungVanBanTuToaDo([
      trangDeuBe([
        [0, 'def f():'],
        [4, 'return 1'],
      ]),
    ]);
    expect(ra.deuBe).toBe(false);
    expect(ra.doDuoc).toContain('quá ít để kết luận');
  });

  it('lề trái lấy x NHỎ NHẤT, không phải x phổ biến nhất', () => {
    const dong: [number, string][] = [[0, 'def f(xs):']];
    for (let i = 0; i < 30; i++) dong.push([4, `xs.append(${i})`]);
    const { text, deuBe } = dungVanBanTuToaDo([trangDeuBe(dong)]);
    expect(deuBe).toBe(true);
    expect(text.split('\n')[0]).toBe('def f(xs):');
    expect(text.split('\n')[1]).toBe('    xs.append(0)');
  });

  it('bản chụp `pdf-boc-ra.txt` ĐÚNG là thứ hàm này dựng ra hôm nay', () => {
    expect(rutLeKhoiMa(dungVanBanTuToaDo(MAU_CHU).text)).toBe(
      PDF_THO.replace(/\r\n?/g, '\n'),
    );
  });

  it('không có mẩu chữ nào (PDF scan): nói ra, không ném', () => {
    const ra = dungVanBanTuToaDo([]);
    expect(ra).toEqual({
      text: '',
      deuBe: false,
      doDuoc: 'không có mẩu chữ nào',
    });
  });
});

describe('rutLeKhoiMa — khối mã thụt ĐỀU là lỗi mà kiemThutLe không thấy', () => {
  it('rút lề chung của khối ```…``` về 0', () => {
    const vao = [
      'Đoạn văn ở cột 0.',
      '  ```python',
      '  def f():',
      '      return 1',
      '  ```',
    ].join('\n');
    expect(rutLeKhoiMa(vao).split('\n')).toEqual([
      'Đoạn văn ở cột 0.',
      '```python',
      'def f():',
      '    return 1',
      '```',
    ]);
  });

  it('khối mã vốn ở cột 0 thì KHÔNG đụng tới', () => {
    const vao = ['```python', 'def f():', '    return 1', '```'].join('\n');
    expect(rutLeKhoiMa(vao)).toBe(vao);
  });
});

describe('PDF — giới hạn đo được, không phải phỏng đoán', () => {
  const tuPdf = () =>
    svc.parseTemplate(
      bocRacPdf(rutLeKhoiMa(PDF_THO)),
      'lesson-fstring.pdf',
      MOC,
    );

  it('bài từ PDF cho ra CA CHẤM, CHỖ TRỐNG và CODE y hệt bản .md', () => {
    const pdf = tuPdf();
    const md = svc.parseTemplate(MD_MAU, 'lesson-fstring.md', MOC);
    expect(pdf.errors).toEqual([]);
    expect(md.errors).toEqual([]);

    expect(pdf.lesson!.step_1).toEqual(md.lesson!.step_1);
    expect(pdf.lesson!.step_3).toEqual(md.lesson!.step_3);
    expect(pdf.lesson!.step_4).toEqual(md.lesson!.step_4);

    const four = b4(pdf.lesson);
    expect(four.tests).toHaveLength(3);
    expect(four.starterCode).toContain('\n    result = []');
    expect(b3(pdf.lesson).scaffold?.template).toContain('\n    {{slot1}}');
  });

  it('CHỖ KHÔNG GIỐNG ĐƯỢC: dòng dài bị ngắt theo bề rộng trang', () => {
    expect(PDF_THO).toContain('`f"\n{x!r}"`');

    const pdf = tuPdf();
    const md = svc.parseTemplate(MD_MAU, 'lesson-fstring.md', MOC);
    const the = (l: typeof pdf.lesson) =>
      b2(l).classify?.tokens?.map((t) => t.label);
    expect(the(md.lesson)).toContain('f"{x!r}"');
    expect(the(pdf.lesson)).toContain('f"');
    expect(the(pdf.lesson)).toHaveLength(6);

    expect(pdf.warnings.some((w) => w.includes('BỀ RỘNG TRANG'))).toBe(true);
    expect(md.warnings).toEqual([]);
  });

  it('LƯỚI AN TOÀN còn nguyên: bản bóc PHẲNG vẫn bị TỪ CHỐI', () => {
    const { errors } = svc.parseTemplate(
      bocRacPdf(PDF_PHANG),
      'lesson-fstring.pdf',
      MOC,
    );
    expect(errors.some((e) => e.includes('MẤT THỤT LỀ'))).toBe(true);
  });

  it('khôi phục SAI thì lưới an toàn vẫn bắt được', () => {
    const hong = rutLeKhoiMa(PDF_THO).replace(/^[ ]+/gm, '');
    const { errors } = svc.parseTemplate(hong, 'lesson-fstring.pdf', MOC);
    expect(errors.some((e) => e.includes('MẤT THỤT LỀ'))).toBe(true);
  });
});
