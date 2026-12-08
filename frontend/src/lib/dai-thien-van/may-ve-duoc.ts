/**
 * Máy này có nên chạy 3D sống không. Chốt D7: KHÔNG trên điện thoại và máy yếu. Màn hẹp do nơi gọi chặn (ngưỡng đi
 * cùng CSS của từng màn); ở đây là phần của MÁY: ít nhân hoặc ít bộ nhớ, không có WebGL 2, hoặc chỉ vẽ được bằng CPU.
 * Không import gì: hỏi xong mới biết có đáng tải thư viện 3D hay không.
 */
export function veDuoc3d(): boolean {
  const may = navigator as Navigator & { deviceMemory?: number };
  // Trình duyệt không khai (Safari, Firefox với bộ nhớ) thì coi là đủ: còn phép đo nhịp khung đỡ phía sau.
  if ((may.hardwareConcurrency || 8) <= 4 || (may.deviceMemory ?? 8) <= 4) return false;
  const g = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!g) return false;
  // Cờ trên không đủ: Chromium không có card vẫn cấp ngữ cảnh vẽ bằng CPU (đo 30/11: ca trình duyệt mất 40 giây).
  const t = g.getExtension('WEBGL_debug_renderer_info');
  const ten = t ? String(g.getParameter(t.UNMASKED_RENDERER_WEBGL)) : '';
  g.getExtension('WEBGL_lose_context')?.loseContext();
  return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(ten);
}
