export const KHOA_HOC_THU = 'python_advanced';

export const SO_BAI_HOC_THU = 3;

export function laBaiHocThu(lessonNo: number): boolean {
  return (
    Number.isInteger(lessonNo) && lessonNo >= 1 && lessonNo <= SO_BAI_HOC_THU
  );
}
