'use client';

import { useState } from 'react';

import CodeBlock from '@/components/lesson-chrome/exercises/CodeBlock';
import CopyCodeButton from '@/components/lesson-chrome/exercises/CopyCodeButton';
import TryItButton from '@/components/lesson-chrome/TryItButton';
import { ghiSuKien } from '@/lib/learning-events';
import { codeName, toCodeLines } from '@/lib/py-highlight';
import { withRichText } from '@/lib/rich-text';
import {
  doanDuocHinh,
  doanDuocOutput,
  khopDapAn,
  maDeThu,
  type ReadBlock,
} from '@/lib/studio-lesson';

import BangCuon from '../BangCuon';
import c from '../studio-chrome.module.css';
import { paragraphs, ScreenShell } from './chrome';
import type { LessonScreenProps } from './props';
import StepTrace from './StepTrace';

function KetQua({ expected }: { expected: string }) {
  return (
    <div className={c.readExpected}>
      <span className={c.readExpectedLabel}>Kết quả:</span>
      <pre>{expected}</pre>
    </div>
  );
}

function CongDuDoan({
  expected,
  daNop,
  onNop,
}: {
  expected: string;
  daNop: string | undefined;
  onNop: (doan: string) => void;
}) {
  const [doan, setDoan] = useState('');

  if (daNop === undefined) {
    return (
      <form
        className={c.tracePredict}
        onSubmit={(e) => {
          e.preventDefault();
          if (doan.trim()) onNop(doan.trim());
        }}
      >
        <p className={c.tracePredictAsk}>
          <strong>Đoán trước đã:</strong> đoạn code trên in ra gì?
        </p>
        <p className={c.tracePredictWhy}>
          Đoán sai cũng được — chính lúc thấy mình đoán sai là lúc kết quả dưới đây
          đáng đọc nhất. Đọc mà không đoán thì gần như không đọng lại gì. In ra nhiều
          dòng thì gõ liền nhau trên một dòng cũng được.
        </p>
        <span className={c.tracePredictLine}>
          <input
            className={c.tracePredictInput}
            value={doan}
            onChange={(e) => setDoan(e.target.value)}
            placeholder="đoạn code trên in ra gì?"
            aria-label="Đoán xem đoạn code trên in ra gì"
            autoComplete="off"
            spellCheck={false}
          />
          <button type="submit" className={c.tracePredictGo} disabled={!doan.trim()}>
            Xem kết quả
          </button>
        </span>
      </form>
    );
  }

  const khop = khopDapAn(daNop, expected);

  return (
    <>
      <p className={khop ? c.traceVerdictOk : c.traceVerdictNo}>
        {khop ? 'Khớp. ' : 'Chưa khớp từng ký tự. '}
        <span className={c.traceVerdictNote}>
          Bạn đoán <code>{daNop}</code>.
          {khop
            ? ''
            : ' Phép so chỉ bỏ khoảng trắng, không bỏ dấu nháy hay dấu ngoặc — nên đoán đúng ý mà viết khác dấu vẫn ra dòng này. Đối chiếu với kết quả thật ngay dưới.'}
        </span>
      </p>
      <KetQua expected={expected} />
    </>
  );
}

function CongDuDoanHinh({
  daNop,
  onNop,
  children,
}: {
  daNop: string | undefined;
  onNop: (doan: string) => void;
  children: React.ReactNode;
}) {
  const [doan, setDoan] = useState('');
  if (daNop !== undefined) return <>{children}</>;
  return (
    <form
      className={c.tracePredict}
      onSubmit={(e) => {
        e.preventDefault();
        if (doan.trim()) onNop(doan.trim());
      }}
    >
      <p className={c.tracePredictAsk}>
        <strong>Trước khi mở hình:</strong> trục ngang là gì, trục dọc là gì, và hình
        sẽ có mấy cột (hoặc mấy đường)?
      </p>
      <p className={c.tracePredictWhy}>
        Đoán sai cũng được — mở ra rồi tự đối chiếu. Phần này không chấm, vì không có
        đáp án nào máy đọc được cho một cái biểu đồ.
      </p>
      <span className={c.tracePredictLine}>
        <input
          className={c.tracePredictInput}
          value={doan}
          onChange={(e) => setDoan(e.target.value)}
          placeholder="ngang: giờ, dọc: số cốc, 10 cột"
          aria-label="Đoán xem biểu đồ sắp hiện trông thế nào"
          autoComplete="off"
        />
        <button type="submit" className={c.tracePredictGo} disabled={!doan.trim()}>
          Mở hình
        </button>
      </span>
    </form>
  );
}

function Block({
  block,
  thu,
  daNop,
  onNop,
  coCongHinh,
  onThu,
  onDoanTrace,
}: {
  block: ReadBlock;
  thu?: string | null;
  daNop: string | undefined;
  onNop: (doan: string) => void;
  onThu?: () => void;
  onDoanTrace?: (dung: boolean) => void;
  coCongHinh?: boolean;
}) {
  switch (block.type) {
    case 'paragraph':
      if (block.heading) return <h3>{withRichText(block.text)}</h3>;
      if (block.rich) return <p>{withRichText(block.text)}</p>;
      return <p>{paragraphs(block.text)}</p>;

    case 'code':
      return (
        <>
          <div className={c.readCode}>
            <CodeBlock
              filename={codeName(block.lang)}
              langTag="ví dụ trong bài"
              action={<CopyCodeButton code={block.code} />}
              lines={toCodeLines(block.code, undefined, block.lang)}
            />
          </div>
          {doanDuocOutput(block) && block.expected ? (
            <CongDuDoan expected={block.expected} daNop={daNop} onNop={onNop} />
          ) : block.expected ? (
            <KetQua expected={block.expected} />
          ) : null}
          {thu ? (
            <TryItButton
              code={thu}
              label={
                thu.includes('# ── Đoạn ')
                  ? 'Thử trong IDE (kèm các đoạn trên)'
                  : 'Thử ngay trong IDE'
              }
              spaced
              onOpen={onThu}
            />
          ) : null}
          {block.trace ? <StepTrace trace={block.trace} code={block.code} onDoan={onDoanTrace} /> : null}
        </>
      );

    case 'terminal':
      return (
        <>
          <div className={c.readTerminal}>
            <span className={c.readTerminalLabel}>Terminal — gõ trên máy của bạn</span>
            {block.code
              .replace(/\n+$/, '')
              .split('\n')
              .map((line, i) => (
                <pre key={i}>
                  <span aria-hidden="true">$ </span>
                  {line}
                </pre>
              ))}
          </div>
          {block.expected ? (
            <p className={c.readTerminalNote}>
              <strong>Dấu hiệu thành công:</strong> {paragraphs(block.expected)}
            </p>
          ) : null}
        </>
      );

    case 'figure': {
      const anh = (
        <figure className={c.readFigure}>
          <a href={block.src} target="_blank" rel="noopener noreferrer" title="Mở hình ở khổ lớn">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={block.src} alt={block.alt} width={780} height={455} loading="lazy" />
          </a>
        </figure>
      );
      if (!coCongHinh) return anh;
      return (
        <CongDuDoanHinh daNop={daNop} onNop={onNop}>
          {anh}
        </CongDuDoanHinh>
      );
    }

    case 'table':
      return (
        <BangCuon className={c.readTable} nhacClass={c.readTableNhac}>
          <table>
            <thead>
              <tr>
                {block.headers.map((h, i) => (
                  <th key={i} scope="col">
                    {paragraphs(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>{paragraphs(cell)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </BangCuon>
      );

    case 'diagram':
      return (
        <figure className={c.readDiagram}>
          <figcaption className={c.readDiagramTitle}>{paragraphs(block.title)}</figcaption>
          <div className={c.readDiagramGrid}>
            {block.lanes.map((lane, i) => (
              <div key={i} className={c.readDiagramLane}>
                <p className={c.readDiagramLabel}>{paragraphs(lane.label)}</p>
                <ol className={c.readDiagramSteps}>
                  {lane.steps.map((step, j) => (
                    <li key={j}>
                      <code>{step}</code>
                    </li>
                  ))}
                </ol>
                <p className={c.readDiagramNote}>{paragraphs(lane.note)}</p>
              </div>
            ))}
          </div>
        </figure>
      );

    default: {
      const unhandled: never = block;
      void unhandled;
      return null;
    }
  }
}

type Props = Pick<
  LessonScreenProps,
  'lesson' | 'scr' | 'metaLabel' | 'draft' | 'update'
>;

export default function ReadScreen({ lesson, scr, metaLabel, draft, update }: Props) {
  const slices = lesson.step_1?.read ?? [];
  const at = scr.index ?? 0;
  const blocks = slices[at] ?? [];

  return (
    <ScreenShell
      scr={scr}
      metaLabel={metaLabel}
      title={
        slices.length > 1
          ? `${lesson.step_1?.heading || 'Bài đọc'} · phần ${at + 1}/${slices.length}`
          : lesson.step_1?.heading || 'Bài đọc'
      }
    >
      <div className={c.read} data-gh-flow="">
        {blocks.map((block, i) => (
          <Block
            key={i}
            block={block}
            thu={block.type === 'code' && block.tryIt ? maDeThu(slices, at, i) : null}
            coCongHinh={doanDuocHinh(blocks, i)}
            daNop={draft.readGuess?.[`${at}-${i}`]}
            onNop={(doan) => {
              update({ readGuess: { ...(draft.readGuess ?? {}), [`${at}-${i}`]: doan } });
              const dapAn = block.type === 'code' && doanDuocOutput(block) ? block.expected : undefined;
              ghiSuKien('X-Predict.Submit', {
                screenKey: scr.key,
                payload: {
                  gate: dapAn ? 'output' : 'figure',
                  block: i,
                  ...(dapAn ? { correct: khopDapAn(doan, dapAn) } : {}),
                },
              });
            }}
            onThu={() => ghiSuKien('X-IDE.Open', { screenKey: scr.key, payload: { block: i } })}
            onDoanTrace={(dung) =>
              ghiSuKien('X-Predict.Submit', {
                screenKey: scr.key,
                payload: { gate: 'trace', block: i, correct: dung },
              })
            }
          />
        ))}
      </div>
    </ScreenShell>
  );
}
