import { withInlineCode } from '@/lib/inline-code';
import FeedbackBanner from '@/components/lesson-chrome/exercises/FeedbackBanner';
import ShellB from '@/components/lesson-chrome/ShellB';
import {
  isChoiceScreen,
  phanCuaMan,
  PHAN_NHAN,
  type LessonScreen,
  type PlayGame,
  type StudioLesson as Lesson,
} from '@/lib/studio-lesson';

import type { RunResult } from '../runner/types';
import type { SandboxTestRow } from '@/components/lesson-chrome/exercises/SandboxEditor';
import type { ConsoleLine } from '@/components/lesson-chrome/exercises/Console';

export type ScreenVerdict = { correct: boolean; explain?: string };

export const ICON = {
  book: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2z" /><path d="M8 3v18" />
    </svg>
  ),
  code: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9 8-4 4 4 4M15 8l4 4-4 4" />
    </svg>
  ),
  help: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1.5.9-1.5 1.7v.5" /><line x1="12" y1="17" x2="12" y2="17" />
    </svg>
  ),
  bulb: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2Z" />
    </svg>
  ),
  swap: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 3 21 7l-4 4M21 7H9M7 21l-4-4 4-4M3 17h12" />
    </svg>
  ),
  play: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="6 4 20 12 6 20 6 4" />
    </svg>
  ),
};

export function paragraphs(text?: string): React.ReactNode {
  if (!text) return text;
  const parts = text.split(/\n{2,}/);
  if (parts.length === 1) return withInlineCode(parts[0]);
  return parts.map((part, i) => (
    <span key={i} style={{ display: 'block', marginTop: i ? 8 : 0 }}>
      {withInlineCode(part)}
    </span>
  ));
}

export function eyebrowOf(
  scr: LessonScreen,
  che?: 'graded' | 'procedure' | 'free',
): { icon: React.ReactNode; label: string } {
  const map: Record<string, { icon: React.ReactNode; label: string }> = {
    phim: { icon: ICON.play, label: 'Phim ngắn' },
    brief: { icon: ICON.book, label: 'Tổng quan bài' },
    read: { icon: ICON.book, label: 'Bài đọc' },
    practice: { icon: ICON.bulb, label: 'Luyện tập' },
    theory: { icon: ICON.book, label: 'LÝ THUYẾT' },
    context: { icon: ICON.book, label: 'Ngữ cảnh' },
    explain: { icon: ICON.code, label: 'Giải thích từng dòng' },
    memory: { icon: ICON.swap, label: 'Mô hình bộ nhớ' },
    misconception: { icon: ICON.bulb, label: 'Ngộ nhận' },
    predict: { icon: ICON.code, label: 'Dự đoán kết quả' },
    mcq: { icon: ICON.help, label: 'Trắc nghiệm' },
    classify: { icon: ICON.swap, label: 'Phân loại thao tác' },
    selfExplain: { icon: ICON.bulb, label: 'Tự giải thích' },
    scaffold: { icon: ICON.swap, label: 'Lắp ghép khung mã' },
    trace: { icon: ICON.book, label: 'Nhật ký biến đổi' },
    counter: { icon: ICON.help, label: 'Tái dự đoán' },
    sandbox: { icon: ICON.play, label: 'Thử thách độc lập' },
    recap: { icon: ICON.bulb, label: 'Tổng kết' },
  };
  const games: Record<PlayGame['type'], { icon: React.ReactNode; label: string }> = {
    traceTable: { icon: ICON.book, label: 'Game · Theo dõi biến' },
    match: { icon: ICON.swap, label: 'Game · Nối cặp' },
    trueFalse: { icon: ICON.help, label: 'Game · Đúng hay sai' },
    fill: { icon: ICON.swap, label: 'Game · Điền mảnh code' },
    parsons: { icon: ICON.play, label: 'Game · Ghép code ▶' },
    spotError: { icon: ICON.bulb, label: 'Game · Săn lỗi' },
    debug: { icon: ICON.play, label: 'Game · Sửa code ▶' },
    selfExplain: { icon: ICON.bulb, label: 'Tự giải thích' },
  };
  if (scr.kind === 'game' && scr.gameType) return games[scr.gameType];
  const found = map[scr.kind] ?? { icon: ICON.book, label: scr.label };
  const phan = phanCuaMan(scr.kind);
  if (!phan) return { icon: found.icon, label: found.label };
  const ten =
    phan === 'baiTap' && che === 'procedure'
      ? 'Thực hành trên máy'
      : phan === 'baiTap' && che === 'free'
        ? 'Chạy thử'
        : PHAN_NHAN[phan];
  return { icon: found.icon, label: `${ten} · ${found.label}` };
}

export function indentOf(line: string): number {
  return Math.floor((line.length - line.trimStart().length) / 4);
}

export function ScreenShell({
  scr,
  metaLabel,
  title,
  description,
  centered,
  verdict,
  children,
}: {
  scr: LessonScreen;
  metaLabel?: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
  centered?: boolean;
  verdict?: ScreenVerdict | null;
  children?: React.ReactNode;
}) {
  const eyebrow = eyebrowOf(scr);
  return (
    <ShellB
      eyebrowIcon={eyebrow.icon}
      eyebrowLabel={eyebrow.label}
      metaLabel={metaLabel}
      title={title ?? ''}
      description={description}
      centered={centered}
      layout={scr.kind === 'read' || scr.kind === 'theory' ? 'flow' : 'split'}
    >
      {children}
      {verdict && (
        <FeedbackBanner
          correct={verdict.correct}
          title={
            scr.kind === 'selfExplain'
              ? verdict.correct
                ? 'Đã ghi nhận — tự so với lời giải thích mẫu'
                : 'Chưa đủ ý — viết thêm nhé'
              : verdict.correct
                ? 'Chính xác!'
                :
                  isChoiceScreen(scr.kind)
                  ? 'Chưa đúng — đáp án đúng và lý do của từng phương án ở ngay trên'
                  : 'Chưa đúng — thử lại nhé'
          }
          explanation={paragraphs(verdict.explain)}
        />
      )}
    </ShellB>
  );
}

export function lessonCodeOf(lesson: Lesson): string | undefined {
  return lesson.step_1?.code?.kind === 'demo' ? undefined : lesson.step_1?.code?.source;
}

export function showEditorOf(lesson: Lesson): boolean {
  const four = lesson.step_4;
  return Boolean(
    four?.tests?.length || four?.starterCode || four?.solutionCode || !four?.procedure?.length,
  );
}

export function sandboxMode(lesson: Lesson): 'graded' | 'procedure' | 'free' {
  if (lesson.step_4?.tests?.length) return 'graded';
  return lesson.step_4?.procedure?.length ? 'procedure' : 'free';
}

export function testRows(lesson: Lesson, data: RunResult | null | undefined): SandboxTestRow[] {
  return (lesson.step_4?.tests ?? []).map((t, i) => {
    const got = data?.tests?.[i];
    return {
      label: t.name || ('call' in t ? t.call : `Ca ${i + 1}`),
      detail: got?.detail,
      status: !data || !got ? 'pending' : got.passed ? 'pass' : 'fail',
    };
  });
}

export function gameConsole(data: RunResult | undefined): ConsoleLine[] | null {
  if (!data) return null;
  const lines: ConsoleLine[] = [];
  if (data.output)
    for (const line of data.output.replace(/\n$/, '').split('\n')) lines.push({ text: line });
  if (data.error) lines.push({ text: data.error, tone: 'err' });
  if (!lines.length)
    lines.push({ text: 'Chương trình chạy xong, không in ra gì.', tone: 'muted' });
  return lines;
}
