'use client';

import { useState } from 'react';

import CodeBlock from '@/components/lesson-chrome/exercises/CodeBlock';
import { ghiSuKien } from '@/lib/learning-events';
import { codeName, toCodeLines } from '@/lib/py-highlight';
import { withRichText } from '@/lib/rich-text';
import { khopDapAn } from '@/lib/studio-lesson';

import type { RunResult } from '../runner/types';

import c from '../studio-chrome.module.css';
import { paragraphs, ScreenShell } from './chrome';
import type { LessonScreenProps } from './props';

type Props = Pick<
  LessonScreenProps,
  'lesson' | 'scr' | 'metaLabel' | 'draft' | 'update' | 'chayThu' | 'running' | 'busy'
>;

export default function PracticeScreen({
  lesson,
  scr,
  metaLabel,
  draft,
  update,
  chayThu,
  running,
  busy,
}: Props) {
  const [ketQuaTheoCau, setKetQuaTheoCau] = useState<Record<number, RunResult>>({});
  const [daChayTheoCau, setDaChayTheoCau] = useState<Record<number, boolean>>({});

  const items = lesson.step_2?.practice ?? [];
  const at = scr.index ?? 0;
  const item = items[at];
  if (!item) return null;

  const rich = (text: string) => <span className={c.practiceRich}>{withRichText(text)}</span>;

  const typed = draft.practice?.[at] ?? '';
  const shown = Boolean(draft.practiceSeen?.[at]);

  const chayDuoc = Boolean(item.answerCode && item.answerExpected);
  const ketQua = ketQuaTheoCau[at] ?? null;
  const daChay = Boolean(daChayTheoCau[at]);


  return (
    <ScreenShell
      scr={scr}
      metaLabel={metaLabel}
      title={
        items.length > 1
          ? `Câu ${at + 1}/${items.length}`
          : 'Câu luyện tập'
      }
      description={item.rich ? rich(item.prompt) : paragraphs(item.prompt)}
    >
      <div className={c.practice}>
        {item.promptCode && (
          <div className={c.readCode}>
            <CodeBlock
              filename={codeName(item.promptLang)}
              langTag="đề bài"
              lines={toCodeLines(item.promptCode, undefined, item.promptLang)}
            />
          </div>
        )}
        {item.hint && (
          <details key={at} className={c.practiceHint}>
            <summary>Gợi ý</summary>
            <p>{rich(item.hint)}</p>
          </details>
        )}
        <label className={c.practiceNote} htmlFor={`practice-${at}`}>
          {chayDuoc
            ? 'Tự viết code của bạn rồi bấm Chạy thử. Nền tảng so đầu ra với đáp án mẫu — không chấm điểm, không tính vào XP.'
            : 'Tự viết câu trả lời của bạn trước. Không ai chấm phần này — nó được lưu lại trên máy bạn để đối chiếu với đáp án mẫu.'}
        </label>
        <textarea
          id={`practice-${at}`}
          className={c.practiceInput}
          value={typed}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          placeholder="Viết câu trả lời (hoặc đoạn code) của bạn…"
          onChange={(e) => {
            update({ practice: { ...(draft.practice ?? {}), [at]: e.target.value } });
            if (ketQua)
              setKetQuaTheoCau((truoc) =>
                Object.fromEntries(
                  Object.entries(truoc).filter(([k]) => Number(k) !== at),
                ),
              );
          }}
        />
        {chayDuoc && (
          <>
            <button
              type="button"
              className={c.practiceRun}
              disabled={!typed.trim() || running || busy}
              onClick={() => {
                setDaChayTheoCau((truoc) => ({ ...truoc, [at]: true }));
                chayThu(typed, (data) =>
                  setKetQuaTheoCau((truoc) => ({ ...truoc, [at]: data })),
                );
              }}
            >
              {running ? 'Đang chạy…' : '▶ Chạy thử'}
            </button>
            {ketQua && (
              <div className={c.practiceResult} role="status">
                {ketQua.error ? (
                  <p className={c.practiceVerdictNo}>
                    Chương trình dừng vì lỗi — đọc dòng cuối để biết chỗ hỏng.
                  </p>
                ) : (
                  <p
                    className={
                      khopDapAn(ketQua.output ?? '', item.answerExpected ?? '')
                        ? c.practiceVerdictOk
                        : c.practiceVerdictNo
                    }
                  >
                    {khopDapAn(ketQua.output ?? '', item.answerExpected ?? '')
                      ? 'Đầu ra khớp đáp án mẫu.'
                      : 'Đầu ra chưa khớp từng ký tự. Phép so chỉ bỏ khoảng trắng, nên khác dấu nháy hay dấu ngoặc vẫn ra dòng này — đối chiếu với đáp án mẫu.'}
                  </p>
                )}
                <pre>{ketQua.error ? ketQua.error : (ketQua.output || '(không in ra gì)')}</pre>
              </div>
            )}
          </>
        )}
        {shown ? (
          <div className={c.practiceAnswer}>
            <h4>Đáp án mẫu</h4>
            {item.rich ? <p>{rich(item.answer)}</p> : <p>{paragraphs(item.answer)}</p>}
            {item.answerCode && (
              <div className={c.readCode}>
                <CodeBlock
                  filename={codeName(item.answerLang)}
                  langTag="đáp án mẫu"
                  lines={toCodeLines(item.answerCode, undefined, item.answerLang)}
                />
              </div>
            )}
            {item.answerExpected && (
              <div className={c.readExpected}>
                <span className={c.readExpectedLabel}>Kết quả:</span>
                <pre>{item.answerExpected}</pre>
              </div>
            )}
            <p className={c.practiceNote}>
              Đáp án mẫu là MỘT cách làm đúng, không phải cách duy nhất. Khác mà ra cùng kết
              quả thì vẫn đúng.
            </p>
          </div>
        ) : (
          <button
            type="button"
            className={c.practiceReveal}
            disabled={!typed.trim() || (chayDuoc && !daChay)}
            onClick={() => {
              update({ practiceSeen: { ...(draft.practiceSeen ?? {}), [at]: true } });
              ghiSuKien('X-Answer.Reveal', {
                screenKey: scr.key,
                payload: { item: at, runnable: Boolean(chayDuoc) },
              });
            }}
          >
            {!typed.trim()
              ? 'Viết thử rồi mới xem được'
              : chayDuoc && !daChay
                ? 'Chạy thử rồi mới xem được'
                : 'Xem đáp án'}
          </button>
        )}
      </div>
    </ScreenShell>
  );
}
