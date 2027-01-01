const LOI_MANG = /failed to fetch|load failed|networkerror|network request failed/i;

export function chuLoi(error: unknown, duPhong = 'Không kết nối được máy chủ.'): string {
  const loi = error instanceof Error ? error.message : '';
  if (LOI_MANG.test(loi)) return 'Không nối được tới máy chủ. Kiểm tra mạng rồi thử lại.';
  return loi || duPhong;
}
