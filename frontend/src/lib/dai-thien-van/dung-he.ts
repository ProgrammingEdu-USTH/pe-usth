// Bốn khoá → bốn hệ, đọc TỪ TỦ SÁCH nên không nơi nào trong đài kể một danh sách bài khác. Chỉ gọi ở máy chủ: tệp này kéo
// cả danh mục theo, đừng nhập nó vào một component phía client.
import { BOOKSHELF_COURSES } from '@/components/bookshelf/bookshelf-catalog';
import { buildLessonHref } from '@/components/bookshelf/bookshelf-progress';

import { moTaBai } from './quan-trac';
import SO_BAI from './so-bai.json';
import type { HeVT } from './vu-tru';

export function dungHe(): HeVT[] {
  const so = SO_BAI as unknown as Record<string, [number, number]>;
  return BOOKSHELF_COURSES.map((k) => ({
    slug: k.slug,
    courseId: k.courseId,
    ten: k.title,
    gioiThieu: k.tagline,
    chom: k.stages.map((c) => ({
      ten: c.subtitle,
      sao: c.lessons.map((b) => {
        // Số ca và số màn chỉ có thật cho khoá Python; khoá đọc có số phút (khi giáo trình khai).
        const dem = k.courseId === 'python_advanced' ? so[b.code] : undefined;
        return {
          no: b.no,
          ma: b.code,
          ten: b.title,
          href: buildLessonHref(k.lessonBaseHref, b),
          moTa: dem
            ? moTaBai({ code: b.code, title: b.title, ca: dem[0], man: dem[1] })
            : k.courseId !== 'python_advanced' && b.minutes > 0
              ? `khoảng ${b.minutes} phút`
              : '',
        };
      }),
    })),
  }));
}
