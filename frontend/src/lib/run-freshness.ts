export const NHAN_KET_QUA_CU = 'Kết quả này của bản code trước — bấm Chạy để cập nhật.';

export function ketQuaLaCu({
  daChay,
  dangGo,
  coKetQua,
}: {
  daChay: string | null;
  dangGo: string;
  coKetQua: boolean;
}): boolean {
  if (!coKetQua) return false;
  if (daChay === null) return false;
  return daChay !== dangGo;
}
