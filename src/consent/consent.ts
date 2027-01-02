export const MUC_DICH = [
  'hoc_can_thiet',
  'nghien_cuu',
  'lien_he',
  'ai',
] as const;

export type MucDich = (typeof MUC_DICH)[number];

export const MUC_BAT_BUOC: readonly MucDich[] = ['hoc_can_thiet'];

export const MUC_TUOI = 'du_18_tuoi';

export type HangDongY = {
  purpose: string;
  granted: boolean;
  version: string;
  createdAt: Date;
};

export function hangMoiNhat<T extends HangDongY>(
  xepMoiTruoc: readonly T[],
): Map<string, T> {
  const ra = new Map<string, T>();
  for (const h of xepMoiTruoc) {
    if (!ra.has(h.purpose)) ra.set(h.purpose, h);
  }
  return ra;
}

export function conHieuLuc(
  hang: HangDongY | undefined,
  phienBan: string,
): boolean {
  return !!phienBan && !!hang && hang.granted && hang.version === phienBan;
}

export function duocPhep(
  moiNhat: Map<string, HangDongY>,
  purpose: MucDich,
  phienBan: string,
): boolean {
  return [MUC_TUOI, ...MUC_BAT_BUOC, purpose].every((muc) =>
    conHieuLuc(moiNhat.get(muc), phienBan),
  );
}

export function trangThai(moiNhat: Map<string, HangDongY>, phienBan: string) {
  const daTraLoi = (muc: string) => moiNhat.get(muc)?.version === phienBan;
  return {
    version: phienBan,
    purposes: MUC_DICH.map((purpose) => {
      const h = moiNhat.get(purpose);
      return {
        purpose,
        required: MUC_BAT_BUOC.includes(purpose),
        granted: h && h.version === phienBan ? h.granted : null,
        version: h?.version ?? null,
        decidedAt: h?.createdAt ?? null,
      };
    }),
    adultConfirmed: conHieuLuc(moiNhat.get(MUC_TUOI), phienBan),
    needsDecision: ![MUC_TUOI, ...MUC_DICH].every(daTraLoi),
  };
}

export function docLuaChon(
  vao: Record<string, unknown>,
): Record<MucDich, boolean> | null {
  const khoa = Object.keys(vao);
  if (khoa.length !== MUC_DICH.length) return null;
  const hopLe = MUC_DICH.every(
    (m) => khoa.includes(m) && typeof vao[m] === 'boolean',
  );
  return hopLe ? (vao as Record<MucDich, boolean>) : null;
}
