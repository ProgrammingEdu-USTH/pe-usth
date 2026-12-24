import { BadRequestException } from '@nestjs/common';

import {
  GIOI_HAN,
  KHOA_CAM_PAYLOAD,
  RE_UUID_V4,
  laKindHopLe,
  type LearningEventKind,
} from './learning-event-kinds';

export type SuKienSach = {
  eventId: string;
  kind: LearningEventKind;
  courseId: string | null;
  lessonNo: number | null;
  screenKey: string | null;
  payload: Record<string, unknown> | null;
  clientAt: Date | null;
};

export type LyDoBo =
  | 'khong_phai_object'
  | 'eid_la'
  | 'kind_la'
  | 'payload_cam'
  | 'payload_qua_nhieu_khoa';

export type KetQuaLoc = {
  events: SuKienSach[];
  dropped: number;
  reasons: Partial<Record<LyDoBo, number>>;
};

const KHOA_CAM: ReadonlySet<string> = new Set(KHOA_CAM_PAYLOAD);

export function catChuoi(value: string, tran: number): string {
  return value.length <= tran ? value : value.slice(0, tran - 1) + '…';
}

function chuoiHoacNull(value: unknown, tran: number): string | null {
  if (typeof value !== 'string') return null;
  const t = value.trim();
  return t ? catChuoi(t, tran) : null;
}

function soBaiHoacNull(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value)) return null;
  return value > 0 && value <= 100_000 ? value : null;
}

export function gioClientHoacNull(
  value: unknown,
  bayGio = Date.now(),
): Date | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const t = new Date(value).getTime();
  if (!Number.isFinite(t)) return null;
  return Math.abs(t - bayGio) <= GIOI_HAN.lechClientAtMs ? new Date(t) : null;
}

export function catGiaTri(value: unknown): unknown {
  if (value === null) return null;
  if (typeof value === 'string') return catChuoi(value, GIOI_HAN.kyTuChuoi);
  if (typeof value === 'number')
    return Number.isFinite(value) ? value : undefined;
  if (typeof value === 'boolean') return value;
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    for (const item of value.slice(0, GIOI_HAN.phanTuMang)) {
      if (item === null) out.push(null);
      else if (typeof item === 'string')
        out.push(catChuoi(item, GIOI_HAN.kyTuChuoi));
      else if (typeof item === 'number' && Number.isFinite(item))
        out.push(item);
      else if (typeof item === 'boolean') out.push(item);
    }
    return out;
  }
  return undefined;
}

export function locSuKien(
  raw: unknown,
  bayGio = Date.now(),
): { ok: true; event: SuKienSach } | { ok: false; reason: LyDoBo } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, reason: 'khong_phai_object' };
  }
  const o = raw as Record<string, unknown>;
  if (typeof o.eid !== 'string' || !RE_UUID_V4.test(o.eid)) {
    return { ok: false, reason: 'eid_la' };
  }
  if (!laKindHopLe(o.kind)) return { ok: false, reason: 'kind_la' };

  let payload: Record<string, unknown> | null = null;
  const rawPayload = o.payload;
  if (
    rawPayload &&
    typeof rawPayload === 'object' &&
    !Array.isArray(rawPayload)
  ) {
    const vao = rawPayload as Record<string, unknown>;
    const khoa = Object.keys(vao);
    if (khoa.length > GIOI_HAN.khoaPayload) {
      return { ok: false, reason: 'payload_qua_nhieu_khoa' };
    }
    for (const k of khoa) {
      if (KHOA_CAM.has(k)) return { ok: false, reason: 'payload_cam' };
    }
    const ra: Record<string, unknown> = {};
    for (const k of khoa) {
      const v = catGiaTri(vao[k]);
      if (v !== undefined) ra[catChuoi(k, 64)] = v;
    }
    payload = Object.keys(ra).length ? ra : null;
  }

  return {
    ok: true,
    event: {
      eventId: o.eid.toLowerCase(),
      kind: o.kind,
      courseId: chuoiHoacNull(o.courseId, GIOI_HAN.kyTuCourseId),
      lessonNo: soBaiHoacNull(o.lessonNo),
      screenKey: chuoiHoacNull(o.screenKey, GIOI_HAN.kyTuScreenKey),
      payload,
      clientAt: gioClientHoacNull(o.clientAt, bayGio),
    },
  };
}

export function soByte(value: unknown): number {
  return Buffer.byteLength(JSON.stringify(value) ?? '', 'utf8');
}

export function locLo(raw: unknown, bayGio = Date.now()): KetQuaLoc {
  if (!Array.isArray(raw)) {
    throw new BadRequestException('Trường `events` phải là một mảng sự kiện.');
  }
  if (raw.length > GIOI_HAN.suKienMoiLo) {
    throw new BadRequestException(
      `Một lô tối đa ${GIOI_HAN.suKienMoiLo} sự kiện, nhận được ${raw.length}.`,
    );
  }
  const byte = soByte(raw);
  if (byte > GIOI_HAN.byteMoiLo) {
    throw new BadRequestException(
      `Một lô tối đa ${GIOI_HAN.byteMoiLo} byte, nhận được ${byte}.`,
    );
  }
  const events: SuKienSach[] = [];
  const reasons: Partial<Record<LyDoBo, number>> = {};
  let dropped = 0;
  for (const item of raw) {
    const r = locSuKien(item, bayGio);
    if (r.ok) events.push(r.event);
    else {
      dropped += 1;
      reasons[r.reason] = (reasons[r.reason] ?? 0) + 1;
    }
  }
  return { events, dropped, reasons };
}
