import { phimCua, sapTheoPhim } from './phim/index.ts';

export const STUDIO_LESSON_SCHEMA = 'studio-lesson/v1';

export const STUDIO_LESSON_SCHEMA_V2 = 'studio-lesson/v2';

export type McqOption = string | { text: string; correct?: boolean; detail?: string };

export type Mcq = {
  question: string;
  options: McqOption[];
  correct?: number;
  explanation?: string;
};

const NOI_DE_CODE = '\n\n';

export function tachDeVaCode(question: string): { de: string; code?: string } {
  const at = question.indexOf(NOI_DE_CODE);
  if (at < 0) return { de: question };
  const code = question.slice(at + NOI_DE_CODE.length).trim();
  if (!code) return { de: question.slice(0, at) };
  return { de: question.slice(0, at), code };
}

export type PredictOption = {
  id: string;
  title: string;
  detail?: string;
  correct?: boolean;
};

export type MemoryModel = {
  heapAddr?: string;
  stack?: { label?: string; name: string; ptr?: string }[];
  heap?: {
    type?: string;
    refcount?: number;
    cells?: { value: string; id?: string; note?: string }[];
    note?: string;
  };
  assertion?: string;
  assertionResult?: string;
};

export type LessonBriefData = {
  eyebrow: string[];
  title: string;
  goal?: string;
  task: string;
  predict?: string;
  code?: string;
  tests?: string[];
  reflect?: string;
};

export type LessonFigure = {
  name?: string;
  src: string;
  caption: string;
  alt: string;
};

export type TheoryBlock = {
  title: string;
  body?: string;
  bullets?: string[];
  figure?: LessonFigure;
};

export type TraceRow = {
  line: number;
  fn?: string;
  depth?: number;
  enter?: true;
  set?: [string, string][];
  out?: string;
  ret?: string;
  exc?: string;
};

export type ReadTrace = {
  predict: {
    kind: 'final' | 'count' | 'mid';
    prompt: string;
    answer: string;
    var?: string;
    line?: number;
  };
  rows: TraceRow[];
  elided?: number;
  elidedAt?: number;
};

export type ReadBlock =
  | { type: 'paragraph'; text: string; heading?: true; rich?: true }
  | { type: 'code'; code: string; lang?: string; expected?: string; tryIt?: true; trace?: ReadTrace }
  | { type: 'terminal'; code: string; expected?: string }
  | { type: 'figure'; src: string; alt: string }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | {
      type: 'diagram';
      title: string;
      lanes: { label: string; steps: string[]; note: string }[];
    };

export const READ_BLOCK_TYPES: ReadBlock['type'][] = [
  'paragraph',
  'code',
  'terminal',
  'figure',
  'table',
  'diagram',
];

export function maDeThu(
  read: ReadBlock[][] | undefined,
  lat: number,
  khoi: number,
): string | null {
  if (!read?.length) return null;
  const doan: string[] = [];
  for (let i = 0; i <= lat && i < read.length; i++) {
    const khoiCuaLat = read[i] ?? [];
    const den = i === lat ? khoi : khoiCuaLat.length - 1;
    for (let j = 0; j <= den && j < khoiCuaLat.length; j++) {
      const b = khoiCuaLat[j];
      if (b.type === 'code' && b.tryIt) doan.push(b.code.replace(/\s+$/, ''));
    }
  }
  if (!doan.length) return null;
  if (doan.length === 1) return `${doan[0]}\n`;
  return `${doan.map((c, i) => `# ── Đoạn ${i + 1} ──\n${c}`).join('\n\n')}\n`;
}

export function khopDapAn(doan: string, dapAn: string): boolean {
  const gon = (s: string) => s.replace(/\s+/g, '');
  return gon(doan).length > 0 && gon(doan) === gon(dapAn);
}

export const DOAN_OUTPUT_MAX_DONG = 2;
export const DOAN_OUTPUT_MAX_KY_TU = 40;

const THU_VIEN_VE_HINH = /\bplt\.|matplotlib|\bsns\.|plotly|ipywidgets|\.savefig\(/;

export function doanDuocOutput(block: ReadBlock): boolean {
  if (block.type !== 'code') return false;
  const exp = (block.expected ?? '').trim();
  if (!exp) return false;
  if (block.trace) return false;
  if (THU_VIEN_VE_HINH.test(block.code)) return false;
  if (exp.split('\n').filter((d) => d.trim()).length > DOAN_OUTPUT_MAX_DONG) return false;
  if (exp.length > DOAN_OUTPUT_MAX_KY_TU) return false;
  const gon = (s: string) => s.replace(/\s+/g, '');
  if (gon(block.code).includes(gon(exp))) return false;
  return true;
}

export function doanDuocHinh(khoi: ReadBlock[], i: number): boolean {
  if (khoi[i]?.type !== 'figure') return false;
  const truoc = khoi.slice(0, i);
  return truoc.some((b) => b.type === 'code') && !truoc.some((b) => b.type === 'figure');
}

export type Step1 = {
  heading?: string;
  read?: ReadBlock[][];
  brief?: LessonBriefData;
  theory?: TheoryBlock[];
  figure?: LessonFigure;
  context?: {
    title?: string;
    body?: string;
    example?: string;
    prereq?: string;
    level?: string;
    files?: string[];
  };
  code?: { filename?: string; version?: string; source: string; kind?: 'demo' | 'lesson' };
  predict?: { question: string; options: PredictOption[]; code?: string };
  memory?: MemoryModel;
  explain?: { n?: number; title?: string; body: string }[];
  misconception?: { title?: string; body: string; code?: string };
};

export type ClassifyBin = {
  key: string;
  title: string;
  subtitle?: string;
  desc?: string;
};

export type PracticeItem = {
  prompt: string;
  answer: string;
  answerCode?: string;
  answerExpected?: string;
  rich?: true;
  promptCode?: string;
  promptLang?: string;
  answerLang?: string;
  hint?: string;
};

const TAKEAWAY = 'Điều cần giữ lại';
const NOT_AN_IDEA = new Set(['Nguồn và đối chiếu', 'Minh họa theo trạng thái', 'Biến thể và lỗi thường gặp']);

export function keyIdeas(read: ReadBlock[][] | undefined): string[] {
  const blocks = (read ?? []).flat();
  if (!blocks.some((b) => b.type === 'paragraph' && b.heading))
    return (read ?? []).flatMap((slice) => {
      const first = slice.find((b) => b.type === 'paragraph');
      return first?.type === 'paragraph' ? [first.text] : [];
    });
  const takeaway: string[] = [];
  const headings: string[] = [];
  let inside = false;
  for (const block of blocks) {
    if (block.type !== 'paragraph') continue;
    if (block.heading) {
      const name = block.text.replace(/ \(tiếp\)$/, '');
      inside = name === TAKEAWAY;
      if (name !== TAKEAWAY && !NOT_AN_IDEA.has(name) && !headings.includes(name)) headings.push(name);
    } else if (inside) takeaway.push(block.text);
  }
  return takeaway.length ? takeaway : headings;
}

export type Step2 = {
  heading?: string;
  mcq?: Mcq[];
  practice?: PracticeItem[];
  classify?: {
    instruction?: string;
    bins: ClassifyBin[];
    tokens: { label: string; bin: string }[];
  };
  selfExplain?: {
    prompt: string;
    placeholder?: string;
    rubric?: { label: string; keywords: string[] }[];
    sample?: string;
  };
};

export type Step3 = {
  heading?: string;
  task?: { title?: string; body?: string; rule?: string };
  scaffold?: {
    template: string;
    slots: { n: number; placeholder?: string; answer: string }[];
    bank: { label: string; slot: number; trap?: string }[];
  };
  trace?: { input?: (number | string)[]; steps: { label?: string; text: string }[] };
  counter?: { question: string; options: string[]; correct: string };
};

export type LessonTest =
  | { name: string; call: string; expect: string }
  | { name: string; input: unknown; expected: unknown };

export function laCaDuLieu(
  t: LessonTest,
): t is { name: string; input: unknown; expected: unknown } {
  return !('call' in t);
}

export type LessonContractCall = {
  mode?: 'script' | 'function';
  inputVariable?: string;
  resultVariable?: string;
  returnType?: string;
};

export type LessonFile = { name: string; content: string; kind?: 'module' | 'data' };

export type LessonDataFile = string;

export type LessonContract = {
  sig: string;
  does?: string;
  takes?: string;
  gives?: string;
  effect?: string;
  call?: string;
};

export type Step4 = {
  heading?: string;
  task?: { title?: string; body?: string; io?: { label: string; value: string }[] };
  starterCode?: string;
  solutionCode?: string;
  hints?: { title: string; body: string }[];
  procedure?: string[];
  tests?: LessonTest[];
  contract?: LessonContractCall;
  forbid?: string[];
  files?: LessonFile[];
  dataFiles?: LessonDataFile[];
  contracts?: LessonContract[];
  gate?: boolean;
  solutionWithheld?: boolean;
  env?: string;
  packages?: StudioPackage[];
};

export type StudioPackage = 'numpy' | 'pandas' | 'matplotlib' | 'tzdata';

export type TraceTableGame = {
  type: 'traceTable';
  code: string;
  columns: string[];
  rows: { step: string; values: Record<string, string | null> }[];
  answers: Record<string, string>;
};
export type MatchGame = {
  type: 'match';
  pairs: { left: string; right: string }[];
  rightOrder: number[];
};
export type TrueFalseGame = {
  type: 'trueFalse';
  prompt?: string;
  items: { statement: string; answer: boolean; explain?: string }[];
};
export type FillGame = { type: 'fill' };
export type ParsonsGame = {
  type: 'parsons';
  head: string;
  tail: string;
  lines: { id: string; text: string }[];
  distractors: { id: string; text: string; reason: string }[];
  order: string[];
};
export type SpotErrorGame = {
  type: 'spotError';
  code: string;
  firstLine: number;
  line: number;
  lines?: number[];
  label: string;
  fix?: string;
};
export type DebugGame = { type: 'debug'; code: string; label: string };
export type SelfExplainGame = { type: 'selfExplain' };

export type PlayGame = { id: string; title: string } & (
  | TraceTableGame
  | MatchGame
  | TrueFalseGame
  | FillGame
  | ParsonsGame
  | SpotErrorGame
  | DebugGame
  | SelfExplainGame
);

export type Play = {
  level: 'B' | 'I' | 'N';
  boss?: boolean;
  games: PlayGame[];
  selfExplainMinWords?: number;
};

export type StudioLesson = {
  schema?: string;
  revision?: string;
  play?: Play;
  title?: string;
  subtitle?: string;
  source?: {
    kind?: string;
    filename?: string;
    parser?: string;
    importedAt?: string;
    slides?: string;
  };
  step_1?: Step1;
  step_2?: Step2;
  step_3?: Step3;
  step_4?: Step4;
};

export type StepKey = 'step_1' | 'step_2' | 'step_3' | 'step_4';

export const STEP_KEYS: StepKey[] = ['step_1', 'step_2', 'step_3', 'step_4'];

export const STEP_LABELS: Record<StepKey, string> = {
  step_1: 'Hiểu & Dự đoán',
  step_2: 'Bẫy ngộ nhận',
  step_3: 'Luyện có hỗ trợ',
  step_4: 'Sandbox IDE',
};

export type PresentStep = { key: StepKey; origin: number; label: string };

function hasContent(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.keys(value as object).length > 0;
  return true;
}

export function presentSteps(lesson: StudioLesson): PresentStep[] {
  return STEP_KEYS.map((key, i) => ({ key, origin: i + 1, label: STEP_LABELS[key] }))
    .filter(({ key }) => hasContent(lesson[key]));
}

export function correctIndex(q: Mcq): number {
  if (typeof q.correct === 'number') return q.correct;
  return q.options.findIndex((o) => typeof o === 'object' && o.correct === true);
}

export function optionText(o: McqOption): string {
  return typeof o === 'string' ? o : o.text;
}

export function optionDetail(o: McqOption | undefined): string | undefined {
  return typeof o === 'string' || o === undefined ? undefined : o.detail;
}

export function foldVietnamese(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd');
}

export function rubricScore(
  text: string,
  rubric: { label: string; keywords: string[] }[] = [],
): number {
  const folded = foldVietnamese(text);
  return rubric.filter((row) =>
    row.keywords.some((k) => folded.includes(foldVietnamese(k))),
  ).length;
}

export function assembleScaffold(
  template: string,
  slots: { n: number; placeholder?: string }[],
  picks: Record<number, string>,
): string {
  return slots.reduce(
    (code, slot) =>
      code.replace(
        new RegExp(`\\{\\{\\s*slot${slot.n}\\s*\\}\\}`, 'g'),
        picks[slot.n] || slot.placeholder || `[Slot ${slot.n}]`,
      ),
    template,
  );
}

export type LessonDraft = {
  step: number;
  revision?: string;
  predict: string;
  mcq: Record<number, string>;
  bins: Record<string, string>;
  explanation: string;
  slots: Record<number, string>;
  counter: string;
  code: string;
  practice?: Record<number, string>;
  practiceSeen?: Record<number, boolean>;
  readGuess?: Record<string, string>;
  recall?: string;
  solutionUsed: boolean;
  maCuaToi?: string[];
  done: Record<string, boolean>;
  submitted?: boolean;
  assisted?: boolean;
  games?: Record<string, GameState>;
  score?: LessonScore;
  phim?: { canh: number; chon?: number };
};

export type GameState = {
  matched?: Record<number, number>;
  pending?: number | null;
  misses?: number;
  tf?: Record<number, 'true' | 'false'>;
  cells?: Record<string, string>;
  picked?: string[];
  revealed?: string[];
  line?: number | null;
  code?: string;
};

export type LessonScore = {
  points: number;
  combo: number;
  bestCombo: number;
  attempts: Record<string, number>;
  firstTry: Record<string, boolean>;
};

export const EMPTY_SCORE: LessonScore = {
  points: 0,
  combo: 0,
  bestCombo: 0,
  attempts: {},
  firstTry: {},
};

export function initialLessonDraft(lesson: StudioLesson): LessonDraft {
  const phim = phimCua(lesson);
  return {
    step: 1,
    revision: lesson.revision,
    predict: '',
    mcq: {},
    bins: {},
    explanation: '',
    slots: {},
    counter: '',
    code: phim?.maDau ?? lesson.step_4?.starterCode ?? '',
    ...(phim && { phim: { canh: 0 } }),
    practice: {},
    practiceSeen: {},
    readGuess: {},
    recall: '',
    solutionUsed: false,
    done: {},
    submitted: false,
    assisted: false,
    games: {},
    score: EMPTY_SCORE,
  };
}

export type ScreenKind =
  | 'phim'
  | 'brief'
  | 'read'
  | 'theory'
  | 'context'
  | 'explain'
  | 'memory'
  | 'misconception'
  | 'predict'
  | 'mcq'
  | 'classify'
  | 'practice'
  | 'selfExplain'
  | 'scaffold'
  | 'trace'
  | 'counter'
  | 'sandbox'
  | 'recap'
  | 'game';

export type LessonScreen = {
  key: string;
  kind: ScreenKind;
  origin: 1 | 2 | 3 | 4;
  label: string;
  index?: number;
  gameId?: string;
  gameType?: PlayGame['type'];
};

export type PhanBai = 'lyThuyet' | 'thucHanh' | 'baiTap';

export const PHAN_NHAN: Record<PhanBai, string> = {
  lyThuyet: 'Lý thuyết',
  thucHanh: 'Thực hành',
  baiTap: 'Bài tập',
};

export function phanCuaMan(kind: ScreenKind): PhanBai | null {
  switch (kind) {
    case 'phim':
    case 'brief':
    case 'read':
    case 'theory':
    case 'context':
    case 'explain':
    case 'memory':
    case 'misconception':
      return 'lyThuyet';
    case 'predict':
    case 'mcq':
    case 'classify':
    case 'practice':
    case 'selfExplain':
    case 'scaffold':
    case 'trace':
    case 'counter':
    case 'game':
      return 'thucHanh';
    case 'sandbox':
      return 'baiTap';
    case 'recap':
      return null;
    default: {
      const _het: never = kind;
      return _het;
    }
  }
}

export type NhomMan = { phan: PhanBai | null; tu: number; so: number };

export function nhomMan(screens: LessonScreen[]): NhomMan[] {
  const ra: NhomMan[] = [];
  screens.forEach((scr, i) => {
    const phan = phanCuaMan(scr.kind);
    const cuoi = ra[ra.length - 1];
    if (cuoi && cuoi.phan === phan) cuoi.so += 1;
    else ra.push({ phan, tu: i + 1, so: 1 });
  });
  return ra;
}


const ORIGIN_LABEL: Record<1 | 2 | 3 | 4, string> = {
  1: STEP_LABELS.step_1,
  2: STEP_LABELS.step_2,
  3: STEP_LABELS.step_3,
  4: STEP_LABELS.step_4,
};

function screen(
  key: string,
  kind: ScreenKind,
  origin: 1 | 2 | 3 | 4,
  index?: number,
): LessonScreen {
  return { key, kind, origin, label: ORIGIN_LABEL[origin], index };
}

function buildPlayScreens(lesson: StudioLesson, play: Play): LessonScreen[] {
  const out: LessonScreen[] = [];
  const one = lesson.step_1;
  if (one?.theory?.length) out.push(screen('s1-theory', 'theory', 1));
  if (one?.brief?.task) out.push(screen('s1-brief', 'brief', 1));
  else if (one?.context?.body) out.push(screen('s1-context', 'context', 1));
  if (!play.boss) {
    if (one?.explain?.length) out.push(screen('s1-explain', 'explain', 1));
    if ((one?.predict?.options?.length ?? 0) >= 2) out.push(screen('s1-predict', 'predict', 1));
  }
  for (const game of play.games) {
    if (game.type === 'fill' && !lesson.step_3?.scaffold?.slots?.length) continue;
    if (game.type === 'selfExplain' && !lesson.step_2?.selfExplain?.prompt) continue;
    out.push({ ...screen(`g-${game.id}`, 'game', game.type === 'debug' ? 4 : 3), gameId: game.id, gameType: game.type });
  }
  const four = lesson.step_4;
  if (four?.task?.body || four?.starterCode || four?.tests?.length || four?.solutionCode)
    out.push(screen('s4-sandbox', 'sandbox', 4));
  if (out.length) out.push(screen('recap', 'recap', 4));
  return out;
}

export function gameOf(lesson: StudioLesson, scr: LessonScreen | undefined): PlayGame | undefined {
  if (!scr || scr.kind !== 'game') return undefined;
  return lesson.play?.games.find((g) => g.id === scr.gameId);
}

export function buildScreens(lesson: StudioLesson): LessonScreen[] {
  const man = buildPlainScreens(lesson);
  const phim = phimCua(lesson);
  return phim ? sapTheoPhim(man, phim) : man;
}

export function buildPlainScreens(lesson: StudioLesson): LessonScreen[] {
  if (lesson.play?.games?.length) return buildPlayScreens(lesson, lesson.play);
  const out: LessonScreen[] = [];
  const one = lesson.step_1;
  (one?.read ?? []).forEach((_, i) => out.push(screen(`s1-read-${i}`, 'read', 1, i)));
  if (one?.theory?.length) out.push(screen('s1-theory', 'theory', 1));
  if (one?.brief?.task) out.push(screen('s1-brief', 'brief', 1));
  else if (one?.context?.body || one?.code?.source) out.push(screen('s1-context', 'context', 1));
  if (one?.explain?.length) out.push(screen('s1-explain', 'explain', 1));
  if (one?.memory) out.push(screen('s1-memory', 'memory', 1));
  if (one?.misconception?.body) out.push(screen('s1-misconception', 'misconception', 1));
  if ((one?.predict?.options?.length ?? 0) >= 2) out.push(screen('s1-predict', 'predict', 1));

  const two = lesson.step_2;
  (two?.mcq ?? []).forEach((q, i) => {
    if ((q.options?.length ?? 0) >= 2) out.push(screen(`s2-mcq-${i}`, 'mcq', 2, i));
  });
  if (two?.classify?.tokens?.length) out.push(screen('s2-classify', 'classify', 2));
  (two?.practice ?? []).forEach((_, i) => out.push(screen(`s2-practice-${i}`, 'practice', 2, i)));
  if (two?.selfExplain?.prompt) out.push(screen('s2-self', 'selfExplain', 2));

  const three = lesson.step_3;
  if (three?.scaffold?.slots?.length) out.push(screen('s3-scaffold', 'scaffold', 3));
  if (three?.trace?.steps?.length || (three?.task?.body && !three?.scaffold))
    out.push(screen('s3-trace', 'trace', 3));
  if (three?.counter?.options?.length) out.push(screen('s3-counter', 'counter', 3));

  const four = lesson.step_4;
  if (four?.task?.body || four?.starterCode || four?.tests?.length || four?.solutionCode)
    out.push(screen('s4-sandbox', 'sandbox', 4));

  if (out.length) out.push(screen('recap', 'recap', 4));
  return out;
}

export function letterKey(index: number): string {
  return String.fromCharCode(65 + index);
}

export function keyIndex(key: string): number {
  return key ? key.charCodeAt(0) - 65 : -1;
}

export const SELF_EXPLAIN_MIN = { chars: 60, words: 12 };

export function isGraded(kind: ScreenKind): boolean {
  return (
    kind === 'predict' ||
    kind === 'mcq' ||
    kind === 'classify' ||
    kind === 'selfExplain' ||
    kind === 'scaffold' ||
    kind === 'counter' ||
    kind === 'game'
  );
}

export function isRunnableGame(game: PlayGame | undefined): boolean {
  return game?.type === 'parsons' || game?.type === 'debug';
}

export function parsonsCode(game: ParsonsGame, ids: string[]): string {
  const byId = new Map(game.lines.map((l) => [l.id, l.text]));
  const body = ids.map((id) => byId.get(id) ?? '').join('\n');
  return [game.head, body, game.tail].filter((part) => part !== '').join('\n') + '\n';
}

export function sameTraceValue(typed: string, expected: string): boolean {
  const norm = (v: string) =>
    v
      .trim()
      .replace(/^(['"])(.*)\1$/, '$2')
      .replace(/\s+/g, ' ')
      .toLowerCase();
  return norm(typed) === norm(expected);
}

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function gameAnswered(lesson: StudioLesson, game: PlayGame, d: LessonDraft): boolean {
  const st = d.games?.[game.id] ?? {};
  switch (game.type) {
    case 'traceTable':
      return Object.keys(game.answers).every((k) => (st.cells?.[k] ?? '').trim() !== '');
    case 'match':
      return Object.keys(st.matched ?? {}).length === game.pairs.length;
    case 'trueFalse':
      return game.items.every((_, i) => Boolean(st.tf?.[i]));
    case 'fill':
      return (lesson.step_3?.scaffold?.slots ?? []).every((slot) => d.slots[slot.n]);
    case 'parsons':
      return (st.picked?.length ?? 0) === game.lines.length;
    case 'spotError':
      return st.line != null;
    case 'debug':
      return true;
    case 'selfExplain':
      return d.explanation.trim().length > 0;
  }
}

export function gameVerdict(
  lesson: StudioLesson,
  game: PlayGame,
  d: LessonDraft,
): { correct: boolean; explain?: string } | null {
  const st = d.games?.[game.id] ?? {};
  switch (game.type) {
    case 'traceTable': {
      const wrong = Object.entries(game.answers).filter(
        ([k, v]) => !sameTraceValue(st.cells?.[k] ?? '', v),
      );
      return {
        correct: wrong.length === 0,
        explain: wrong.length
          ? `Còn ${wrong.length} ô chưa đúng. Đọc lại dòng lệnh ở cột "Bước": biến nào vừa đổi, đổi thành gì?`
          : 'Bạn đã chạy chương trình trong đầu đúng như Python.',
      };
    }
    case 'match':
      return {
        correct: true,
        explain: st.misses
          ? `Nối đủ ${game.pairs.length} cặp sau ${st.misses} lần nhầm.`
          : `Nối đúng cả ${game.pairs.length} cặp, không nhầm lần nào.`,
      };
    case 'trueFalse': {
      const wrong = game.items.filter((it, i) => (st.tf?.[i] === 'true') !== it.answer);
      return {
        correct: wrong.length === 0,
        explain: wrong.length
          ? wrong
              .map((it) => `"${it.statement}" là ${it.answer ? 'ĐÚNG' : 'SAI'}. ${it.explain ?? ''}`)
              .join('\n\n')
          : game.items.find((it) => !it.answer)?.explain,
      };
    }
    case 'fill': {
      const scaffold = lesson.step_3?.scaffold;
      const slots = scaffold?.slots ?? [];
      const wrong = slots.find((slot) => d.slots[slot.n] !== slot.answer);
      if (!wrong) return { correct: slots.length > 0, explain: 'Khung mã đã khớp lời giải.' };
      const trap = scaffold?.bank.find((b) => b.label === d.slots[wrong.n])?.trap;
      return {
        correct: false,
        explain: trap
          ? `Ô ${wrong.n}: ${d.slots[wrong.n]} — ${trap}`
          : `Ô ${wrong.n} chưa đúng — thẻ này không làm đúng việc ô cần.`,
      };
    }
    case 'spotError': {
      const hits = game.lines?.length ? game.lines : [game.line];
      const ok = st.line != null && hits.includes(st.line);
      return {
        correct: ok,
        explain: ok
          ? `Chuẩn: ${game.label}.${game.fix ? ` Sửa đúng là: ${game.fix.trim()}` : ''}`
          : 'Dòng này vẫn đúng. Hỏi: dòng nào làm kết quả khác với đề bài yêu cầu?',
      };
    }
    case 'selfExplain': {
      const min = lesson.play?.selfExplainMinWords ?? SELF_EXPLAIN_MIN.words;
      const enough = wordCount(d.explanation) >= min;
      const sample = lesson.step_2?.selfExplain?.sample;
      return {
        correct: enough,
        explain: enough
          ? sample
            ? `So với lời giải thích mẫu: ${sample}`
            : 'Đã ghi lại lời giải thích của bạn.'
          : `Viết thành một câu, ít nhất ${min} từ.`,
      };
    }
    default:
      return null;
  }
}

export function isChoiceScreen(kind: ScreenKind): boolean {
  return kind === 'mcq' || kind === 'predict';
}

export function screenAnswered(d: LessonDraft, key: string): boolean {
  return d.score?.firstTry?.[key] !== undefined;
}

export function screenSettled(scr: LessonScreen, d: LessonDraft): boolean {
  return Boolean(d.done[scr.key]) || (isChoiceScreen(scr.kind) && screenAnswered(d, scr.key));
}

export function firstUnfinished(
  screens: LessonScreen[],
  d: LessonDraft,
): LessonScreen | undefined {
  return screens.find((x) => isGraded(x.kind) && !screenSettled(x, d));
}

export function manChanNopBai(screens: LessonScreen[], d: LessonDraft): number {
  const oSandbox = screens.findIndex((x) => x.kind === 'sandbox');
  const chan = firstUnfinished(screens.slice(0, Math.max(0, oSandbox)), d);
  return chan ? screens.indexOf(chan) + 1 : 0;
}

export function maxReachedStep(screens: LessonScreen[], d: LessonDraft): number {
  return screens.reduce((acc, x, i) => (screenSettled(x, d) ? Math.max(acc, i + 2) : acc), 1);
}

export function buocTheoLink(screens: LessonScreen[], d: LessonDraft, man: string | null): number {
  const i = man === 'dau' ? 0 : screens.findIndex((x) => x.key === man);
  return i >= 0 && i < Math.max(d.step, maxReachedStep(screens, d)) ? i + 1 : d.step;
}

export function gioiHanXemLai(
  soMan: number,
  buocHienTai: number,
  xaNhatDaToi: number,
  daHoanThanh: boolean,
): number {
  if (daHoanThanh) return soMan;
  return Math.max(buocHienTai, Math.min(soMan, xaNhatDaToi));
}

export function markDoneOnNext(
  scr: LessonScreen,
  verdict: { correct: boolean } | null | undefined,
): boolean {
  return !(isGraded(scr.kind) && Boolean(verdict) && !verdict?.correct);
}

export function scoreCheck(
  prev: LessonScore,
  key: string,
  correct: boolean,
): { score: LessonScore; gained: number } {
  const attempts = (prev.attempts[key] ?? 0) + 1;
  const first = attempts === 1;
  const base = { ...prev, attempts: { ...prev.attempts, [key]: attempts } };
  if (!correct)
    return {
      score: {
        ...base,
        combo: 0,
        firstTry: first ? { ...prev.firstTry, [key]: false } : prev.firstTry,
      },
      gained: 0,
    };
  if (prev.firstTry[key] === true) return { score: base, gained: 0 };
  const combo = first ? prev.combo + 1 : 0;
  const gained = first ? (combo >= 3 ? 20 : 10) : 5;
  return {
    score: {
      ...base,
      points: prev.points + gained,
      combo,
      bestCombo: Math.max(prev.bestCombo, combo),
      firstTry: { ...prev.firstTry, [key]: first },
    },
    gained,
  };
}

export function quizPercent(screens: LessonScreen[], d: LessonDraft, boss: boolean): number {
  const graded = screens.filter((x) => isGraded(x.kind));
  if (!graded.length) return 100;
  const first = graded.filter((x) => d.score?.firstTry[x.key] === true).length;
  let pct = Math.round((first / graded.length) * 100);
  if (d.assisted) pct = Math.min(pct, boss ? 60 : 80);
  return Math.max(0, Math.min(100, pct));
}

export function screenVerdict(
  lesson: StudioLesson,
  scr: LessonScreen,
  d: LessonDraft,
): { correct: boolean; explain?: string } | null {
  if (scr.kind === 'predict') {
    const options = lesson.step_1?.predict?.options ?? [];
    const chosen = options[keyIndex(d.predict)];
    const right = options.find((o) => o.correct);
    return {
      correct: Boolean(chosen?.correct),
      explain: chosen?.detail || right?.detail || right?.title,
    };
  }
  if (scr.kind === 'mcq') {
    const q = lesson.step_2?.mcq?.[scr.index ?? 0];
    if (!q) return null;
    const picked = keyIndex(d.mcq[scr.index ?? 0] ?? '');
    const answer = correctIndex(q);
    return {
      correct: picked === answer,
      explain:
        (picked >= 0 ? optionDetail(q.options[picked]) : undefined) ||
        q.explanation ||
        optionDetail(q.options[answer]),
    };
  }
  if (scr.kind === 'classify') {
    const tokens = lesson.step_2?.classify?.tokens ?? [];
    const wrong = tokens.filter((t) => d.bins[t.label] !== t.bin);
    return {
      correct: tokens.length > 0 && wrong.length === 0,
      explain: wrong.length
        ? `Còn ${wrong.length}/${tokens.length} thẻ chưa đúng nhóm.`
        : `Đúng cả ${tokens.length} thẻ.`,
    };
  }
  if (scr.kind === 'selfExplain') {
    const rubric = lesson.step_2?.selfExplain?.rubric ?? [];
    const text = d.explanation.trim();
    if (rubric.length) {
      const got = rubricScore(text, rubric);
      return {
        correct: got >= rubric.length,
        explain: `Đạt ${got}/${rubric.length} ý của rubric.`,
      };
    }
    const words = text.split(/\s+/).filter(Boolean).length;
    const enough = text.length >= SELF_EXPLAIN_MIN.chars && words >= SELF_EXPLAIN_MIN.words;
    const sample = lesson.step_2?.selfExplain?.sample;
    return {
      correct: enough,
      explain: enough
        ? sample
          ? `Đối chiếu với lời giải thích mẫu (mức 2/2): ${sample}`
          : 'Lời giải thích đã được ghi lại cho người chấm.'
        : `Viết thành câu giải thích cơ chế (ít nhất ${SELF_EXPLAIN_MIN.words} từ), đừng gõ cho có.`,
    };
  }
  if (scr.kind === 'scaffold') {
    const slots = lesson.step_3?.scaffold?.slots ?? [];
    const wrong = slots.find((slot) => d.slots[slot.n] !== slot.answer);
    return {
      correct: slots.length > 0 && !wrong,
      explain: wrong ? `Slot ${wrong.n} chưa đúng.` : 'Khung mã đã khớp lời giải.',
    };
  }
  if (scr.kind === 'counter') {
    const counter = lesson.step_3?.counter;
    if (!counter) return null;
    return {
      correct: counter.options[keyIndex(d.counter)] === counter.correct,
      explain: `Đáp án đúng: ${counter.correct}.`,
    };
  }
  if (scr.kind === 'game') {
    const game = gameOf(lesson, scr);
    return game ? gameVerdict(lesson, game, d) : null;
  }
  return null;
}
