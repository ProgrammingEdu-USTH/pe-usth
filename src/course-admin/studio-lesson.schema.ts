export const STUDIO_LESSON_SCHEMA = 'studio-lesson/v1';
export const STUDIO_LESSON_SCHEMA_V2 = 'studio-lesson/v2';

export const DU_LIEU_HOP_LE = [
  'coffee-sales-cc0.csv',
  'don_hang.csv',
  'mon.csv',
  'nguyen_lieu.csv',
  'quay.csv',
] as const;

const TEN_DU_LIEU = /^[a-z0-9_-]+\.csv$/;

export const PLAY_GAME_TYPES = [
  'traceTable',
  'match',
  'trueFalse',
  'fill',
  'parsons',
  'spotError',
  'debug',
  'selfExplain',
] as const;

export type McqOption =
  string | { text: string; correct?: boolean; detail?: string };

export interface Mcq {
  question: string;
  options: McqOption[];
  correct?: number;
  explanation?: string;
}

export interface StudioLesson {
  schema?: string;
  title?: string;
  subtitle?: string;
  source?: {
    kind?: string;
    filename?: string;
    parser?: string;
    importedAt?: string;
  };
  step_1?: Record<string, unknown>;
  step_2?: { mcq?: Mcq[] } & Record<string, unknown>;
  step_3?: Record<string, unknown>;
  step_4?: Record<string, unknown>;
  play?: Record<string, unknown>;
}

export const STEP_KEYS = ['step_1', 'step_2', 'step_3', 'step_4'] as const;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): boolean {
  return typeof value === 'string' && value.trim() !== '';
}

function kiemKyTuDb(x: unknown, duong: string, errors: string[]): void {
  if (typeof x === 'string') {
    for (let i = 0; i < x.length; i++) {
      const m = x.charCodeAt(i);
      if (m === 0) {
        errors.push(
          `${duong || 'nội dung'}: chứa ký tự U+0000 — Postgres jsonb không lưu được, ` +
            'nạp sẽ hỏng và huỷ CẢ lần nạp.',
        );
        return;
      }
      if (m >= 0xd800 && m <= 0xdfff) {
        const doi = m <= 0xdbff ? x.charCodeAt(i + 1) : x.charCodeAt(i - 1);
        const ghep =
          m <= 0xdbff
            ? doi >= 0xdc00 && doi <= 0xdfff
            : doi >= 0xd800 && doi <= 0xdbff;
        if (!ghep) {
          errors.push(
            `${duong || 'nội dung'}: chứa surrogate lẻ — Postgres jsonb không lưu được.`,
          );
          return;
        }
      }
    }
  } else if (Array.isArray(x)) {
    x.forEach((v, i) => kiemKyTuDb(v, `${duong}[${i}]`, errors));
  } else if (isObject(x)) {
    for (const [k, v] of Object.entries(x)) {
      kiemKyTuDb(k, `${duong}.<khoá>`, errors);
      kiemKyTuDb(v, duong ? `${duong}.${k}` : k, errors);
    }
  }
}

export function validateStudioLesson(value: unknown): string[] {
  const errors: string[] = [];
  if (!isObject(value)) return ['Nội dung phải là một object JSON.'];

  kiemKyTuDb(value, '', errors);

  const lesson = value as StudioLesson;

  if (!nonEmptyString(lesson.title)) {
    errors.push('title: thiếu tiêu đề bài học.');
  }

  const present = STEP_KEYS.filter((key) => {
    const step = lesson[key];
    return isObject(step) && Object.keys(step).length > 0;
  });
  if (present.length === 0) {
    errors.push(
      'step_1..step_4: không có bước nào có nội dung. Cần ít nhất một bước.',
    );
  }

  const one = lesson.step_1;
  if (isObject(one) && isObject(one.predict)) {
    const predict = one.predict;
    const options = predict.options;
    if (!Array.isArray(options) || options.length < 2) {
      errors.push('step_1.predict.options: cần ít nhất 2 lựa chọn.');
    } else if (!options.some((o) => isObject(o) && o.correct === true)) {
      errors.push('step_1.predict.options: phải đánh dấu đúng một đáp án.');
    }
  }

  if (isObject(one)) errors.push(...validateTheory(one));

  const two = lesson.step_2;
  if (isObject(two) && two.mcq !== undefined) {
    if (!Array.isArray(two.mcq)) {
      errors.push('step_2.mcq: phải là mảng câu hỏi.');
    } else {
      two.mcq.forEach((q, i) => {
        const at = `step_2.mcq[${i}]`;
        if (!isObject(q)) return errors.push(`${at}: phải là object.`);
        if (!nonEmptyString(q.question))
          errors.push(`${at}.question: thiếu đề bài.`);
        const options = (q as Mcq).options;
        if (!Array.isArray(options) || options.length < 2) {
          errors.push(`${at}.options: cần ít nhất 2 lựa chọn.`);
          return;
        }
        const flagged = options.some(
          (o) => isObject(o) && (o as { correct?: boolean }).correct === true,
        );
        const indexed =
          typeof (q as Mcq).correct === 'number' &&
          (q as Mcq).correct! >= 0 &&
          (q as Mcq).correct! < options.length;
        if (!flagged && !indexed) {
          errors.push(`${at}.correct: chưa chỉ ra đáp án đúng.`);
        }
      });
    }
  }
  if (isObject(two) && isObject(two.classify)) {
    const classify = two.classify;
    const bins = classify.bins;
    const tokens = classify.tokens;
    if (!Array.isArray(bins) || bins.length < 2) {
      errors.push('step_2.classify.bins: cần ít nhất 2 nhóm.');
    }
    if (!Array.isArray(tokens) || tokens.length === 0) {
      errors.push('step_2.classify.tokens: cần ít nhất 1 thẻ.');
    }
    if (Array.isArray(bins) && Array.isArray(tokens)) {
      const keys = new Set(
        bins.filter(isObject).map((b) => String((b as { key: string }).key)),
      );
      tokens.filter(isObject).forEach((t, i) => {
        const bin = String((t as { bin?: string }).bin ?? '');
        if (!keys.has(bin)) {
          errors.push(
            `step_2.classify.tokens[${i}].bin: "${bin}" không khớp nhóm nào.`,
          );
        }
      });
    }
  }

  const three = lesson.step_3;
  if (isObject(three) && isObject(three.scaffold)) {
    const scaffold = three.scaffold;
    const template = scaffold.template;
    const slots = scaffold.slots;
    if (!nonEmptyString(template)) {
      errors.push('step_3.scaffold.template: thiếu khung mã.');
    }
    if (!Array.isArray(slots) || slots.length === 0) {
      errors.push('step_3.scaffold.slots: cần ít nhất 1 slot.');
    } else if (nonEmptyString(template)) {
      slots.filter(isObject).forEach((slot) => {
        const n = (slot as { n?: number }).n;
        if (!String(template).includes(`{{slot${n}}}`)) {
          errors.push(`step_3.scaffold.template: thiếu chỗ đặt {{slot${n}}}.`);
        }
        if (!nonEmptyString((slot as { answer?: string }).answer)) {
          errors.push(`step_3.scaffold.slots: slot ${n} thiếu đáp án.`);
        }
      });
    }
  }

  const four = lesson.step_4;
  if (isObject(four)) {
    const vd = isObject(four.task) ? four.task.io : undefined;
    if (vd !== undefined) {
      if (!Array.isArray(vd) || vd.length === 0) {
        errors.push('step_4.task.io: có khoá nhưng không có hàng nào.');
      } else {
        const nhan = new Set<string>();
        vd.forEach((row, i) => {
          if (!isObject(row))
            return errors.push(`step_4.task.io[${i}]: sai kiểu.`);
          if (!nonEmptyString(row.label))
            errors.push(
              `step_4.task.io[${i}].label: thiếu nhãn (renderer dùng nó làm key).`,
            );
          if (!nonEmptyString(row.value))
            errors.push(`step_4.task.io[${i}].value: thiếu giá trị ví dụ.`);
          if (typeof row.label === 'string') {
            if (nhan.has(row.label))
              errors.push(
                `step_4.task.io[${i}].label: nhãn ${row.label} trùng hàng trước.`,
              );
            nhan.add(row.label);
          }
        });
      }
    }

    const tests = four.tests;
    if (tests !== undefined) {
      if (!Array.isArray(tests) || tests.length === 0) {
        errors.push('step_4.tests: cần ít nhất 1 trường hợp kiểm thử.');
      } else {
        tests.forEach((t, i) => {
          if (!isObject(t)) return errors.push(`step_4.tests[${i}]: sai kiểu.`);
          const laBieuThuc = 'call' in t || 'expect' in t;
          const laDuLieu = 'input' in t || 'expected' in t;
          if (laBieuThuc && laDuLieu) {
            errors.push(
              `step_4.tests[${i}]: trộn hai hợp đồng (call/expect lẫn input/expected).`,
            );
            return;
          }
          if (laDuLieu) {
            if (!('input' in t))
              errors.push(`step_4.tests[${i}].input: thiếu đầu vào.`);
            if (!('expected' in t))
              errors.push(
                `step_4.tests[${i}].expected: thiếu kết quả mong đợi.`,
              );
            if (!nonEmptyString(t.name))
              errors.push(`step_4.tests[${i}].name: ca chấm phải có tên.`);
            return;
          }
          if (!nonEmptyString(t.call))
            errors.push(`step_4.tests[${i}].call: thiếu biểu thức gọi hàm.`);
          if (!nonEmptyString(t.expect))
            errors.push(`step_4.tests[${i}].expect: thiếu kết quả mong đợi.`);
        });
      }
    }
    const laBaiDoc =
      isObject(lesson.step_1) && Array.isArray(lesson.step_1.read);
    if (
      !laBaiDoc &&
      nonEmptyString(four.starterCode) &&
      !Array.isArray(tests)
    ) {
      errors.push('step_4.tests: có code khởi tạo thì phải có phần Test.');
    }
    if (four.files !== undefined) {
      if (!Array.isArray(four.files)) {
        errors.push('step_4.files: phải là mảng { name, content }.');
      } else {
        four.files.forEach((f, i) => {
          if (!isObject(f)) return errors.push(`step_4.files[${i}]: sai kiểu.`);
          const name = f.name;
          if (!nonEmptyString(name) || !/^[\w.-]+$/.test(String(name)))
            errors.push(
              `step_4.files[${i}].name: cần tên file trơn (chữ, số, . _ -).`,
            );
          if (typeof f.content !== 'string')
            errors.push(`step_4.files[${i}].content: phải là chuỗi.`);
        });
      }
    }
    if (four.dataFiles !== undefined) {
      if (!Array.isArray(four.dataFiles)) {
        errors.push('step_4.dataFiles: phải là mảng tên file.');
      } else {
        const daThay = new Set<string>();
        const khai: unknown[] = four.dataFiles;
        khai.forEach((raw, i) => {
          const name = typeof raw === 'string' ? raw : '';
          if (!name || !TEN_DU_LIEU.test(name)) {
            errors.push(
              `step_4.dataFiles[${i}]: cần tên file trơn (chữ thường, số, _ -, .csv).`,
            );
            return;
          }
          if (!(DU_LIEU_HOP_LE as readonly string[]).includes(name)) {
            errors.push(
              `step_4.dataFiles[${i}]: "${name}" không có trong bộ dữ liệu ` +
                `(cho phép: ${DU_LIEU_HOP_LE.join(', ')}).`,
            );
            return;
          }
          if (daThay.has(name))
            errors.push(`step_4.dataFiles[${i}]: "${name}" khai trùng.`);
          daThay.add(name);
        });
      }
    }
  }

  if (lesson.play !== undefined) errors.push(...validatePlay(lesson));

  return errors;
}

function validateFigure(value: unknown, at: string): string[] {
  if (!isObject(value)) return [`${at}: phải là object { src, caption, alt }.`];
  const errors: string[] = [];
  const src = value.src;
  if (!nonEmptyString(src)) errors.push(`${at}.src: thiếu đường dẫn hình.`);
  else if (!/^\/[\w./-]+\.svg$/.test(String(src)))
    errors.push(
      `${at}.src: phải là đường dẫn cùng miền tới file .svg (vd. /static/anim/P02-lifecycle.svg).`,
    );
  if (!nonEmptyString(value.caption))
    errors.push(`${at}.caption: thiếu chú thích.`);
  if (!nonEmptyString(value.alt))
    errors.push(`${at}.alt: thiếu mô tả cho trình đọc màn hình.`);
  return errors;
}

function validateTheory(one: Record<string, unknown>): string[] {
  const errors: string[] = [];
  if (one.figure !== undefined)
    errors.push(...validateFigure(one.figure, 'step_1.figure'));
  if (one.theory === undefined) return errors;
  if (!Array.isArray(one.theory))
    return [...errors, 'step_1.theory: phải là mảng khối lý thuyết.'];
  if (one.theory.length === 0)
    return [
      ...errors,
      'step_1.theory: mảng rỗng — bỏ hẳn khoá này nếu bài không có lý thuyết.',
    ];
  one.theory.forEach((block, i) => {
    const at = `step_1.theory[${i}]`;
    if (!isObject(block)) return errors.push(`${at}: phải là object.`);
    if (!nonEmptyString(block.title))
      errors.push(`${at}.title: thiếu tiêu đề khối.`);
    const bullets = block.bullets;
    if (bullets !== undefined) {
      if (!Array.isArray(bullets))
        errors.push(`${at}.bullets: phải là mảng chuỗi.`);
      else if (!bullets.every((b) => nonEmptyString(b)))
        errors.push(
          `${at}.bullets: mỗi gạch đầu dòng phải là chuỗi không rỗng.`,
        );
    }
    const hasBullets = Array.isArray(bullets) && bullets.length > 0;
    if (!nonEmptyString(block.body) && !hasBullets)
      errors.push(
        `${at}: phải có body hoặc bullets — khối rỗng không hiện được gì.`,
      );
    if (block.figure !== undefined && block.figure !== null)
      errors.push(...validateFigure(block.figure, `${at}.figure`));
  });
  return errors;
}

function validatePlay(lesson: StudioLesson): string[] {
  const errors: string[] = [];
  const play = lesson.play;
  if (!isObject(play)) return ['play: phải là object.'];
  if (!Array.isArray(play.games) || play.games.length === 0)
    return ['play.games: cần ít nhất 1 game.'];
  const ids = new Set<string>();
  play.games.forEach((g, i) => {
    const at = `play.games[${i}]`;
    if (!isObject(g)) return errors.push(`${at}: phải là object.`);
    const id = String(g.id ?? '');
    if (!nonEmptyString(id)) errors.push(`${at}.id: thiếu id.`);
    else if (ids.has(id)) errors.push(`${at}.id: trùng "${id}".`);
    ids.add(id);
    const type = String(g.type ?? '');
    if (!(PLAY_GAME_TYPES as readonly string[]).includes(type)) {
      errors.push(`${at}.type: "${type}" không phải loại game hợp lệ.`);
      return;
    }
    const need = (cond: boolean, msg: string) => {
      if (!cond) errors.push(`${at} (${type}): ${msg}`);
    };
    const four = lesson.step_4;
    const hasTests =
      isObject(four) && Array.isArray(four.tests) && four.tests.length > 0;
    switch (type) {
      case 'traceTable':
        need(
          Array.isArray(g.columns) && g.columns.length > 0,
          'thiếu columns.',
        );
        need(Array.isArray(g.rows) && g.rows.length > 0, 'thiếu rows.');
        need(
          isObject(g.answers) && Object.keys(g.answers).length > 0,
          'không có ô nào để điền.',
        );
        break;
      case 'match':
        need(
          Array.isArray(g.pairs) && g.pairs.length >= 2,
          'cần ít nhất 2 cặp.',
        );
        need(
          Array.isArray(g.rightOrder) &&
            Array.isArray(g.pairs) &&
            g.rightOrder.length === g.pairs.length,
          'rightOrder phải có đúng số phần tử của pairs.',
        );
        break;
      case 'trueFalse':
        need(Array.isArray(g.items) && g.items.length > 0, 'thiếu items.');
        break;
      case 'fill':
        need(
          isObject(lesson.step_3) && isObject(lesson.step_3.scaffold),
          'cần step_3.scaffold.',
        );
        break;
      case 'parsons':
        need(
          Array.isArray(g.lines) && g.lines.length >= 2,
          'cần ít nhất 2 dòng để xếp.',
        );
        need(Array.isArray(g.order), 'thiếu order.');
        need(hasTests, 'chấm bằng chạy code nên bài phải có step_4.tests.');
        break;
      case 'spotError':
        need(nonEmptyString(g.code), 'thiếu code.');
        need(typeof g.line === 'number', 'thiếu số dòng lỗi.');
        break;
      case 'debug':
        need(nonEmptyString(g.code), 'thiếu code cần sửa.');
        need(hasTests, 'chấm bằng chạy code nên bài phải có step_4.tests.');
        break;
      case 'selfExplain':
        need(
          isObject(lesson.step_2) && isObject(lesson.step_2.selfExplain),
          'cần step_2.selfExplain.',
        );
        break;
    }
  });
  return errors;
}
