export const LEARNING_EVENT_KINDS = [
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
] as const;

export type LearningEventKind = (typeof LEARNING_EVENT_KINDS)[number];

export const KIND_LAN_THU: readonly LearningEventKind[] = [
  'Run.Test',
  'Submit',
];

const TAP_KIND: ReadonlySet<string> = new Set<string>(LEARNING_EVENT_KINDS);

export function laKindHopLe(kind: unknown): kind is LearningEventKind {
  return typeof kind === 'string' && TAP_KIND.has(kind);
}

export const MOI_TRUONG_CHAY = ['browser', 'mixed', 'local'] as const;
export type MoiTruongChay = (typeof MOI_TRUONG_CHAY)[number];

export const TRAN_KHOANG_CACH_MS = 10 * 60 * 1000;
export const NGUONG_PHIEN_MS = 5 * 60 * 1000;

export const RE_UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const TRAN_BYTE_MOI_LO = 52_000;

export const TRAN_DEM = 1000;

export const GIOI_HAN = {
  suKienMoiLo: 50,
  byteMoiLo: 52_000,
  khoaPayload: 24,
  kyTuChuoi: 500,
  phanTuMang: 12,
  kyTuCourseId: 64,
  kyTuScreenKey: 64,
  lechClientAtMs: 7 * 24 * 3600 * 1000,
} as const;

export const KHOA_CAM_PAYLOAD: readonly string[] = [
  'code',
  'source',
  'sourceCode',
  'solution',
  'solutionCode',
  'stdout',
  'stderr',
  'output',
  'draft',
  'program',
  'script',
  'codeHash',
  'codeFingerprint',
  'codeState',
  'codeStateId',
  'hash',
];

export const HAN_LUU_NGAY = 90;
