'use client';

import Recap from '@/components/lesson-chrome/exercises/Recap';
import { withoutRichMarks } from '@/lib/rich-tokens';
import { isStaticCourse } from '@/lib/static-courses';
import { EMPTY_SCORE, isGraded, keyIdeas } from '@/lib/studio-lesson';
import { useVaiTro } from '@/lib/use-vai-tro';

import ReviewQuiz from '../ReviewQuiz';
import { sandboxMode } from './chrome';
import type { LessonScreenProps } from './props';

type Props = Pick<
  LessonScreenProps,
  | 'lesson'
  | 'screens'
  | 'courseId'
  | 'draft'
  | 'completed'
  | 'xpGained'
  | 'xpReward'
  | 'result'
  | 'onFinish'
  | 'finishLabel'
  | 'finishDisabled'
  | 'update'
>;

export default function RecapScreen({
  lesson,
  screens,
  courseId,
  draft,
  completed,
  xpGained,
  xpReward,
  result,
  onFinish,
  finishLabel,
  finishDisabled,
  update,
}: Props) {
  const hocThu = useVaiTro() === 'khach';
  const tests = lesson.step_4?.tests ?? [];
  const gate = Boolean(lesson.step_4?.gate);
  const play = lesson.play;
  const boss = Boolean(play?.boss);
  const score = draft.score ?? EMPTY_SCORE;
  const graded = screens.filter((x) => isGraded(x.kind));
  const done = graded.filter((x) => draft.done[x.key]).length;
  const firstTry = graded.filter((x) => score.firstTry[x.key] === true).length;

  const local = isStaticCourse(courseId);
  const quiz = completed ? <ReviewQuiz courseId={courseId} /> : undefined;
  const deOn = local ? undefined : quiz;

  if (play) {
    const xpText =
      completed && xpGained !== null
        ? `+${xpGained} XP`
        : completed
          ? `+${xpReward} XP`
          : `${xpReward} XP`;
    return (
      <Recap
        xpLabel={xpText}
        title={
          completed ? (boss ? '⚔️ Đã hạ Boss của chặng!' : 'Đã hoàn thành bài học!') : 'Tổng kết bài học'
        }
        description={
          (completed
            ? boss
              ? 'Chặng tiếp theo đã mở khoá. '
              : hocThu
                ? 'Bạn đang học thử nên kết quả không được lưu. '
                : 'Tiến độ và XP đã được lưu. '
            : tests.length
              ? 'Nộp bài ở màn sandbox để ghi nhận hoàn thành. '
              : 'Xác nhận khi bạn đã làm xong. ') +
          `XP nhận được tính theo số game bạn làm đúng ngay lần đầu (${firstTry}/${graded.length}).` +
          (draft.assisted ? ' Lượt này có dùng gợi ý/lời giải nên điểm bị giới hạn.' : '')
        }
        stats={[
          { icon: '⭐', value: String(score.points), label: 'Điểm trong bài' },
          { icon: '🔥', value: `x${score.bestCombo}`, label: 'Combo cao nhất' },
          { icon: '🎯', value: `${firstTry}/${graded.length || 0}`, label: 'Đúng ngay lần đầu' },
        ]}
        facts={[
          ...(lesson.step_1?.explain ?? []).map((row) => row.body),
          lesson.step_1?.misconception?.body
            ? `Tránh ngộ nhận: ${lesson.step_1.misconception.body}`
            : undefined,
        ]
          .filter((x): x is string => Boolean(x))
          .slice(0, 3)}
        onFinish={onFinish}
        finishLabel={finishLabel}
        finishDisabled={finishDisabled}
        soSao={screens.length - 1}
        extra={deOn}
      />
    );
  }

  const readSlices = lesson.step_1?.read?.length ?? 0;
  const practice = lesson.step_2?.practice?.length ?? 0;
  const reading = readSlices > 0;
  const quizStat =
    graded.length > 0
      ? { icon: '🎯', value: `${firstTry}/${graded.length}`, label: 'Trắc nghiệm đúng lần đầu' }
      : { icon: '📚', value: `${screens.length - 1}`, label: 'Màn đã học' };

  const daDat = screens.some((x) => x.kind === 'sandbox' && draft.done[x.key]);

  return (
    <Recap
      xpLabel={
        local
          ? completed
            ? 'Đã hoàn thành'
            : 'Chưa đánh dấu'
          : completed
            ? `+${xpGained ?? xpReward} XP`
            : `${xpReward} XP`
      }
      title={completed ? 'Đã hoàn thành bài học!' : 'Tổng kết bài học'}
      description={
        (completed
          ? `${hocThu ? 'Bạn đang học thử nên kết quả không được lưu.' : local ? 'Dấu hoàn thành nằm trên máy này.' : 'Tiến độ và XP đã được lưu.'} Bạn có thể quay lại luyện tập bất cứ lúc nào.`
          : tests.length
            ? daDat
              ? 'Bạn đã làm đạt bài tập. Lưu xong kết quả là bài được tính hoàn thành.'
              : 'Bài này chấm tự động — nộp bài ở màn sandbox để ghi nhận hoàn thành.'
            : sandboxMode(lesson) === 'procedure'
              ? 'Bài này thực hành trên máy lab nên không có ca chấm tự động. Xác nhận khi bạn đã làm xong.'
              : 'Bài đọc — không có ca chấm nào. Xác nhận khi bạn đã đọc hết và thử lại ví dụ.') +
        (graded.length && !local
          ? ` Điểm bài tính theo số câu trắc nghiệm đúng ngay lần trả lời đầu (${firstTry}/${graded.length}) — trả lời sai vẫn đi tiếp được.`
          : '') +
        (draft.assisted
          ? gate
            ? ' Lượt này có dùng gợi ý/lời giải: cửa tự kiểm tra tính là "có hỗ trợ" — hãy tự làm lại với dữ liệu mới.'
            : ' Lượt này có dùng gợi ý/lời giải — thử làm lại không mở gợi ý để chắc kiến thức.'
          : '')
      }
      stats={
        reading
          ? [
              { icon: '📖', value: `${readSlices}`, label: 'Phần đã đọc' },
              { icon: '✍️', value: `${practice}`, label: 'Câu luyện tập' },
              quizStat,
            ]
          : [
              { icon: '🎯', value: `${done}/${graded.length || 0}`, label: 'Câu đã làm đúng' },
              {
                icon: '🧪',
                value: `${result ? result.tests.filter((t) => t.passed).length : completed ? tests.length : 0}/${tests.length}`,
                label: 'Ca kiểm thử đạt',
              },
              { icon: '📚', value: `${screens.length - 1}`, label: 'Màn đã học' },
            ]
      }
      facts={[
        lesson.step_1?.context?.body,
        ...(lesson.step_1?.explain ?? []).map((row) => row.body),
        ...keyIdeas(lesson.step_1?.read ?? []).map(withoutRichMarks),
        lesson.step_1?.misconception?.body
          ? `Tránh ngộ nhận: ${lesson.step_1.misconception.body}`
          : undefined,
      ]
        .filter((x): x is string => Boolean(x))
        .slice(0, 4)}
      onFinish={onFinish}
      finishLabel={finishLabel}
      finishDisabled={finishDisabled}
      soSao={screens.length - 1}
      extra={deOn}
      hoiTruoc={
        completed
          ? undefined
          : {
              daViet: Boolean(draft.recall?.trim()),
              onNop: (chu) => update({ recall: chu }),
            }
      }
    />
  );
}
