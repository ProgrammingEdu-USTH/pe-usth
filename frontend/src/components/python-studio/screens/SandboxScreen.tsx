'use client';

import { useRef } from 'react';

import CodeBlock from '@/components/lesson-chrome/exercises/CodeBlock';
import { ConsoleLine } from '@/components/lesson-chrome/exercises/Console';
import HintSheet from '@/components/lesson-chrome/exercises/HintSheet';
import SandboxEditor from '@/components/lesson-chrome/exercises/SandboxEditor';
import ShellB from '@/components/lesson-chrome/ShellB';
import BonDem from '@/components/phim/BonDem';
import { keoVaoMan } from '@/lib/keo-vao-man';
import { ghiSuKien, ghiSuaMa } from '@/lib/learning-events';
import { giaiThichLoi } from '@/lib/loi-python';
import { catMa, layMaCu } from '@/lib/ma-cu';
import { phimCua } from '@/lib/phim';
import { isStaticCourse } from '@/lib/static-courses';
import { toCodeLines } from '@/lib/py-highlight';

import c from '../studio-chrome.module.css';
import type { RunResult } from '../runner/types';
import { eyebrowOf, paragraphs, sandboxMode, showEditorOf, testRows } from './chrome';
import type { LessonScreenProps } from './props';

type Props = Pick<
  LessonScreenProps,
  | 'courseId'
  | 'lesson'
  | 'scr'
  | 'metaLabel'
  | 'draft'
  | 'update'
  | 'result'
  | 'resultStale'
  | 'ranCode'
  | 'running'
  | 'runtimeStatus'
  | 'onRun'
  | 'onStop'
  | 'busy'
  | 'setMessage'
  | 'hint'
  | 'procedure'
>;

function consoleLines(result: RunResult | null, code: string): ConsoleLine[] | null {
  if (!result) return null;
  const lines: ConsoleLine[] = [];
  if (result.output)
    for (const line of result.output.replace(/\n$/, '').split('\n')) lines.push({ text: line });
  if (result.error) {
    lines.push({ text: result.error, tone: 'err' });
    const g = giaiThichLoi(result.error);
    if (g) lines.push({ text: `→ ${g.ten}${g.dong ? ` (dòng ${g.dong})` : ''}: ${g.cau}` });
  }
  for (const note of result.notes ?? []) lines.push({ text: note, tone: 'muted' });
  if (!lines.length) {
    const runnable = code.split('\n').some((line) => line.trim() && !line.trim().startsWith('#'));
    lines.push({
      text: runnable
        ? result.tests.length
          ? 'Chương trình chạy xong. Không in ra gì cũng được: bài này chấm bằng các ca kiểm thử bên dưới.'
          : 'Chương trình chạy xong, không in ra gì (thêm print() để xem kết quả).'
        : 'Chưa có lệnh nào để chạy — ô soạn mã đang trống hoặc chỉ có dòng chú thích.',
      tone: 'muted',
    });
  }
  return lines;
}

export default function SandboxScreen({
  courseId,
  lesson,
  scr,
  metaLabel,
  draft,
  update,
  result,
  resultStale,
  ranCode,
  running,
  runtimeStatus,
  onRun,
  onStop,
  busy,
  setMessage,
  hint,
  procedure: procedureUi,
}: Props) {
  const phim = phimCua(lesson);
  const four = lesson.step_4;
  const khungMaRef = useRef<HTMLDivElement>(null);
  const mode = sandboxMode(lesson);
  const eyebrow = eyebrowOf(scr, mode);
  const io = phim ? [] : (four?.task?.io ?? []);
  const hints = phim?.goiY ?? four?.hints ?? [];
  const procedure = four?.procedure ?? [];
  const files = four?.files ?? [];
  const contracts = four?.contracts ?? [];
  const gate = Boolean(four?.gate);
  const boss = Boolean(lesson.play?.boss);
  const maDangViet = [phim?.maDau, four?.starterCode, four?.solutionCode].some((m) => m?.trim() === draft.code.trim())
    ? ''
    : draft.code.trim();
  const maCuaToi = Array.isArray(draft.maCuaToi) ? draft.maCuaToi : [];

  return (
    <ShellB
      eyebrowIcon={eyebrow.icon}
      eyebrowLabel={eyebrow.label}
      metaLabel={metaLabel}
      title={phim?.de.ten || four?.task?.title || 'Thử thách độc lập'}
      description={paragraphs(phim?.de.than || four?.task?.body)}
      beside={phim && <BonDem lesson={lesson} result={result} code={ranCode ?? draft.code} tuViet={!draft.solutionUsed} running={running} />}
      layout="split"
    >
      {four?.env && <div className={`${c.note} ${c.noteWarn}`}>{four.env}</div>}
      {boss ? (
        <div className={`${c.note} ${c.boss}`} role="status">
          <strong>⚔️ Trận Boss của chặng.</strong> Không có gợi ý — tự viết và nộp. Lời giải mẫu chỉ mở
          sau lần nộp đầu, và xem nó thì điểm trận này bị giới hạn ở 60%.
        </div>
      ) : (
        gate &&
        !draft.submitted && (
          <div className={c.note} role="status">
            <strong>Cửa tự kiểm tra.</strong> Tự viết và nộp lần đầu trước — lời giải mẫu chỉ mở sau lần nộp
            đó. Mở gợi ý vẫn được, nhưng lượt này sẽ ghi nhận là có hỗ trợ.
          </div>
        )
      )}
      {io.length > 0 && (
        <dl className={c.io}>
          {io.map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <dd><code>{row.value}</code></dd>
            </div>
          ))}
        </dl>
      )}
      {contracts.length > 0 && (
        <details className={c.panel} open={contracts.length <= 2}>
          <summary>
            Mô tả hàm <span>{contracts.map((k) => k.sig.split('(')[0]).join(' · ')}</span>
          </summary>
          <ul className={c.contracts}>
            {contracts.map((k) => (
              <li key={k.sig}>
                <code className={c.sig}>{k.sig}</code>
                {k.does && <p>{k.does}</p>}
                <dl>
                  {k.takes && (<div><dt>Nhận</dt><dd>{k.takes}</dd></div>)}
                  {k.gives && (<div><dt>Trả</dt><dd>{k.gives}</dd></div>)}
                  {k.effect && (<div><dt>Tác dụng</dt><dd>{k.effect}</dd></div>)}
                  {k.call && (<div><dt>Gọi</dt><dd><code>{k.call}</code></dd></div>)}
                </dl>
              </li>
            ))}
          </ul>
        </details>
      )}
      {files.length > 0 && (
        <details className={c.panel}>
          <summary>
            File trong thư mục bài <span>{files.map((f) => f.name).join(' · ')}</span>
          </summary>
          <p className={c.panelNote}>
            Đặt sẵn cạnh main.py mỗi lần chạy (chỉ đọc). Bộ chấm còn dùng thêm dữ liệu mới bạn chưa thấy.
          </p>
          {files.map((f) => (
            <CodeBlock
              key={f.name}
              filename={f.name}
              langTag={f.kind === 'data' ? 'dữ liệu · UTF-8' : 'file cấp sẵn'}
              lines={
                f.kind === 'data'
                  ? f.content.split('\n').map((line, i) => ({ num: i + 1, content: line || ' ' }))
                  : toCodeLines(f.content.replace(/\n+$/, ''))
              }
            />
          ))}
        </details>
      )}
      {procedure.length > 0 && (
        <div className={c.procedure}>
          <div className={c.procedureHead}>
            <strong>Quy trình tham chiếu</strong>
            <button type="button" className={c.resetLink} onClick={procedureUi.toggle}>
              {procedureUi.open ? 'Ẩn đi' : 'Hiện các bước'}
            </button>
          </div>
          {procedureUi.open ? (
            <CodeBlock
              filename="terminal"
              langTag="chạy trên máy của bạn"
              lines={procedure.map((line, i) => ({ num: i + 1, content: line }))}
            />
          ) : (
            <p>
              Tự làm trước trên máy rồi mới mở đối chiếu — {procedure.length} bước.
            </p>
          )}
        </div>
      )}
      {showEditorOf(lesson) && (
        <div ref={khungMaRef}>
        <SandboxEditor
          filename="main.py"
          langTag={runtimeStatus || 'CPython'}
          code={draft.code}
          onCodeChange={(code) => {
            ghiSuaMa();
            update({ code });
          }}
          running={running}
          onRun={onRun}
          coCuon={!phim}
          onStop={onStop}
          onShowSolution={
            four?.solutionCode && (!gate || draft.submitted)
              ? () => {
                  ghiSuKien('Resource.View', {
                    screenKey: scr.key,
                    payload: {
                      resource: 'solution',
                      gate,
                      submitted: Boolean(draft.submitted),
                      again: Boolean(draft.solutionUsed),
                    },
                  });
                  const giu = maDangViet ? catMa(maCuaToi, draft.code) : maCuaToi;
                  update({ code: four.solutionCode!, solutionUsed: true, assisted: true, maCuaToi: giu });
                  setMessage(
                    `Đã chèn lời giải mẫu${isStaticCourse(courseId) ? '' : `, điểm lượt này tối đa ${boss ? 60 : 80}%`}.` +
                      (giu.length ? ' Mã của bạn vẫn còn: bấm "Lấy lại mã của tôi".' : ' Hãy đọc hiểu trước khi nộp.'),
                  );
                }
              : undefined
          }
          onRestoreMine={
            maCuaToi.length
              ? () => {
                  const cu = layMaCu(maCuaToi, maDangViet ? draft.code : null)!;
                  update({ code: cu.ma, maCuaToi: cu.conLai });
                  setMessage(`Đã lấy lại mã của bạn.${cu.conLai.length ? ' Bấm lần nữa để xem bản khác.' : ''}`);
                }
              : undefined
          }
          placeholder={
            mode === 'graded'
              ? undefined
              : mode === 'procedure'
                ? 'Bài này thực hành trên máy lab nên không có ca chấm tự động. Ô này dùng làm nháp: gõ thử rồi bấm "Chạy thử" (chỉ thư viện chuẩn chạy được trong trình duyệt).'
                : 'Bài đọc: không có ca chấm nào, ô này để bạn thử lại ví dụ trong bài. Gõ rồi bấm "Chạy thử" — code chạy ngay trong trình duyệt.'
          }
          consoleLines={consoleLines(result, draft.code)}
          consoleMeta={result ? `${result.duration} ms` : runtimeStatus}
          stale={resultStale}
          figures={result?.figures}
          tests={testRows(lesson, result)}
          noTestsHint={
            mode === 'procedure'
              ? 'Bài này chấm trên máy lab, không có ca tự động'
              : 'Bài đọc — chạy thử tự do, không có ca chấm'
          }
          disabled={busy}
        />
        </div>
      )}
      {hint.open && hints.length > 0 && (
        <HintSheet
          levels={hints.map((h, i) => ({
            title: h.title,
            body: h.body.includes('\n') ? (
              <pre className={c.hintCode}>{h.body}</pre>
            ) : (
              paragraphs(h.body)
            ),
            locked: i > hint.index,
          }))}
          openIndex={hint.index}
          onUnlock={hint.onUnlock}
          onBackToCode={() => {
            hint.onClose();
            keoVaoMan(khungMaRef.current, { tuDau: true });
          }}
        />
      )}
    </ShellB>
  );
}
