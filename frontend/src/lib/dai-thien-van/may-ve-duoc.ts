export function veDuoc3d(): boolean {
  const may = navigator as Navigator & { deviceMemory?: number };
  if ((may.hardwareConcurrency || 8) <= 4 || (may.deviceMemory ?? 8) <= 4) return false;
  const g = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!g) return false;
  const t = g.getExtension('WEBGL_debug_renderer_info');
  const ten = t ? String(g.getParameter(t.UNMASKED_RENDERER_WEBGL)) : '';
  g.getExtension('WEBGL_lose_context')?.loseContext();
  return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(ten);
}
