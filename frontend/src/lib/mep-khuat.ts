/** Phần tử cuộn ngang còn nội dung khuất ở phía nào. CSS dùng nó để làm mờ đúng mép đó. */
export type MepKhuat = 'trai' | 'phai' | 'hai' | undefined;

export function mepKhuat(khung: { scrollLeft: number; clientWidth: number; scrollWidth: number }): MepKhuat {
  // 4px: số đo cuộn của trình duyệt lệch vài phần mười px, không coi là còn khuất.
  const trai = khung.scrollLeft > 4;
  const phai = khung.scrollLeft + khung.clientWidth < khung.scrollWidth - 4;
  return trai && phai ? 'hai' : trai ? 'trai' : phai ? 'phai' : undefined;
}
