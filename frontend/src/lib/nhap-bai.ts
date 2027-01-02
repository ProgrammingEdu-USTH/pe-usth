export const TIEN_TO_NHAP = 'pe-studio-lesson-v1';

export function hauToNhap(courseId: string, lessonNo: number): string {
  return `:${courseId}:${lessonNo}`;
}

export function khoaNhap(owner: number, courseId: string, lessonNo: number): string {
  return `${TIEN_TO_NHAP}:${owner}${hauToNhap(courseId, lessonNo)}`;
}

export function khoaNhapCuaToi(sub: string, courseId: string, lessonNo: number): string[] {
  const hau = hauToNhap(courseId, lessonNo);
  return [`${TIEN_TO_NHAP}:${sub}${hau}`, `${TIEN_TO_NHAP}:-1${hau}:u${sub}`];
}

export function soBaiTuTruyVan(lesson: string | undefined): number {
  const i = Number(lesson);
  return lesson === undefined || !Number.isInteger(i) || i < 0 ? 1 : i + 1;
}
