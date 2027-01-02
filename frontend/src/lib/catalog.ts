import CURRICULA_JSON from '@/lib/curricula.json';

type Curriculum = { modules?: { title: string; lessons: string[] }[] };
const CURRICULA = CURRICULA_JSON.CURRICULA as Record<string, Curriculum>;

export type Level = 'beginner' | 'intermediate' | 'advanced';

export type CatalogCourse = {
  id: string;
  label: string;
  title: string;
  subtitle: string;
  description: string;
  tag?: string;
  level: Level;
  duration: string;
  lessons: number;
  rating: number;
  image: string;
  color: string;
  accent: string;
  mark: string;
  lessonUrl: string;
};


function lessonCount(id: string, fallback: number): number {
  const modules = CURRICULA[id]?.modules;
  if (!modules?.length) return fallback;
  return modules.reduce((sum, m) => sum + m.lessons.length, 0);
}

export const COURSES: CatalogCourse[] = [
  {
    id: 'python_advanced',
    label: 'Python cho Data Analyst',
    title: 'Python cho Data Analyst',
    subtitle: '179 bài: từ phép cộng đầu tiên tới phân tích dữ liệu',
    description:
      'Học bằng cách đọc lời giảng, đọc code kèm kết quả thật rồi tự chạy lại và sửa. Python nền '
      + 'tảng, NumPy, pandas, trực quan hoá (Matplotlib, seaborn, Plotly), OOP và sqlite3, tiến '
      + 'trình và đa luồng, Tkinter — phần lớn bài chạy ngay trong trình duyệt, những bài cần thư '
      + 'viện không có sẵn thì có hướng dẫn chạy trên máy.',
    level: 'beginner',
    duration: '~41 giờ',
    lessons: lessonCount('python_advanced', 179),
    rating: 4.8,
    image: '/static/images/python.webp',
    color: '#2563eb',
    accent: '#e5334b',
    mark: 'Py+',
    lessonUrl: '/lesson/python_advanced',
  },
];

export function findCourse(id: string): CatalogCourse | undefined {
  return COURSES.find((c) => c.id === id);
}

