/**
 * Chia một khoá thành các cặp trang của quyển sách mở (màn rộng). Hàm thuần để `bia-sach.test.mjs` đo được.
 *
 * Mỗi chặng mở bằng một cặp trang: trang trái giới thiệu chặng, trang phải là bài. Chặng dài thì có thêm cặp trang. Số
 * dòng một trang tính theo chiều cao màn, vì laptop 1366×768 và màn 1080 chênh nhau gần gấp đôi chỗ trống.
 */
import type { BookshelfLessonItem, BookshelfStage } from './bookshelf-catalog';

export type IntroSpread = { kind: 'intro' };
export type StageSpread = {
  kind: 'stage';
  stageIdx: number;
  /** 0 = cặp trang mở chặng (trang trái là lời giới thiệu). */
  part: number;
  left: BookshelfLessonItem[];
  right: BookshelfLessonItem[];
};
export type Spread = IntroSpread | StageSpread;

/** Bài có tên xuống dòng thứ hai cao hơn dòng thường chừng này. */
const LONG_ROW = 1.27;

export type PageSize = { rows: number; chars: number };

/**
 * Một trang chứa được bao nhiêu dòng, và mỗi dòng bao nhiêu ký tự. Các số trừ đi là kích thước trong book.module.css
 * (lề trang, chân trang, tên chặng ở đầu trang): đổi ở đó thì đổi ở đây. Lệch một chút cũng không mất bài nào, vì trang
 * tự cuộn khi tràn.
 */
export function pageSize(viewportWidth: number, viewportHeight: number): PageSize {
  const compact = viewportHeight <= 760;
  const book = compact ? viewportHeight - 92 : Math.min(780, viewportHeight - 112);
  const rows = Math.floor((book - (compact ? 74 : 92) - 37) / 44);
  const page = Math.min(1180, viewportWidth - 152) / 2;
  const text = page - (compact ? 80 : 96) - 132;
  return { rows: Math.max(5, rows), chars: Math.max(16, Math.floor(text / 7.8)) };
}

function takePage(lessons: BookshelfLessonItem[], from: number, { rows, chars }: PageSize): BookshelfLessonItem[] {
  const page: BookshelfLessonItem[] = [];
  let used = 0;
  for (let i = from; i < lessons.length; i += 1) {
    used += lessons[i].title.length > chars ? LONG_ROW : 1;
    if (used > rows && page.length > 0) break;
    page.push(lessons[i]);
  }
  return page;
}

export function buildSpreads(stages: Pick<BookshelfStage, 'lessons'>[], size: PageSize): Spread[] {
  const spreads: Spread[] = [{ kind: 'intro' }];
  stages.forEach(({ lessons }, stageIdx) => {
    let at = 0;
    let part = 0;
    do {
      const left = part === 0 ? [] : takePage(lessons, at, size);
      at += left.length;
      const right = takePage(lessons, at, size);
      at += right.length;
      spreads.push({ kind: 'stage', stageIdx, part, left, right });
      part += 1;
    } while (at < lessons.length);
  });
  return spreads;
}

/** Cặp trang mở đầu một chặng, hoặc đúng cặp trang có bài `lessonNo` của chặng đó. */
export function findSpread(spreads: Spread[], stageIdx: number, lessonNo?: number | null): number {
  let first = 0;
  for (let i = 0; i < spreads.length; i += 1) {
    const s = spreads[i];
    if (s.kind !== 'stage' || s.stageIdx !== stageIdx) continue;
    if (first === 0) first = i;
    if (lessonNo != null && [...s.left, ...s.right].some((l) => l.no === lessonNo)) return i;
  }
  return first;
}
