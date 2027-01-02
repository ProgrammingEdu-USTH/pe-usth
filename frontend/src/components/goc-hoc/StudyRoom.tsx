'use client';

import { useEffect, useRef, useState } from 'react';

import { hasStoredSession } from '@/lib/course-progress';
import { buildContent, EMPTY_USER, type LessonMetaRow, type ModuleRow } from '@/lib/goc-hoc';
import { choSoCoTran } from '@/lib/goc-hoc-cho-so';
import { khoHoc } from '@/lib/kho-hoc';
import type { GocHocHoSo } from '@/lib/ho-so/bai-ke';
import { KHOA_HO_SO, khoMay } from '@/lib/ho-so/kho';
import { KHOA_CHUP } from '@/lib/ho-so/kieu';
import { laySo, phienTrongMay, taiKhoanCua, type KetQua } from '@/lib/so-nguoi-hoc';

import { initStudyRoom } from './engine';
import { lofi } from './lofi';
import { SHELL_HTML } from './shell';
import '@/components/snow/snow.css';
import './scene.css';
import './scene-thien-van.css';

const TRAN_CHO_MS = 3000;

const KHOA_DA_MO_DAU = 'pe-goc-hoc-da-mo-dau';
const daXemMoDau = () => {
  try {
    return sessionStorage.getItem(KHOA_DA_MO_DAU) === '1';
  } catch {
    return false;
  }
};
const ghiDaXemMoDau = () => {
  try {
    sessionStorage.setItem(KHOA_DA_MO_DAU, '1');
  } catch {
  }
};

async function layHoSo() {
  if (!hasStoredSession(phienTrongMay()) && !khoMay()?.getItem(KHOA_CHUP) && !khoMay()?.getItem(KHOA_HO_SO)) return null;
  try {
    return (await import('@/lib/ho-so/bai-ke')).hoSoChoGocHoc();
  } catch {
    return null;
  }
}

const LS_TEN = 'pe_goc_hoc_ten';

export type StudyRoomProps = {
  courseId: string;
  courseName: string;
  lessonUrl: string;
  modules: ModuleRow[];
  meta: LessonMetaRow[];
  feedbackUrl?: string | null;
};

export default function StudyRoom(props: StudyRoomProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [canhSan, setCanhSan] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let dispose: (() => void) | null = null;
    let huy = false;

    const total = props.modules.reduce((s, m) => s + m.lessons.length, 0);

    const daXem = daXemMoDau();
    const phienLuc = phienTrongMay();
    const duPhong = hasStoredSession(phienLuc) ? { ...EMPTY_USER, signedIn: true, taiKhoan: taiKhoanCua(phienLuc) } : EMPTY_USER;
    const huyCho = choSoCoTran<KetQua & { hoSo: GocHocHoSo | null }>(
      laySo(props.courseId, total).then(async (so) => ({ ...so, hoSo: await layHoSo() })),
      TRAN_CHO_MS,
      { user: duPhong, done: [], hoSo: null },
      ({ user, done, hoSo }, muon) => {
        if (huy || !hostRef.current) return;
        if (dispose) {
          dispose();
          dispose = null;
        }
        const content = buildContent({
          courseId: props.courseId,
          courseName: props.courseName,
          lessonUrl: props.lessonUrl,
          modules: props.modules,
          meta: props.meta,
          completed: new Set(done),
        });
        host.innerHTML = SHELL_HTML;
        dispose = initStudyRoom(host, {
          content,
          user,
          hoSo,
          feedback: props.feedbackUrl ?? null,
          boQuaMoDau: muon || daXem,
          ten: {
            doc: () => khoHoc.getItem(LS_TEN),
            ghi: (v: string) => {
              try {
                if (v) khoHoc.setItem(LS_TEN, v);
                else khoHoc.removeItem(LS_TEN);
              } catch {
              }
            },
          },
        });
        setCanhSan(true);
        ghiDaXemMoDau();
        if (!muon && user.taiKhoan === 'that') void import('@/lib/ho-so/dong-bo').then((m) => m.dongBoKhaoSat()).catch(() => undefined);
      },
    );

    return () => {
      huy = true;
      huyCho();
      if (dispose) dispose();
      lofi.stop();
      host.innerHTML = '';
    };
  }, [props.courseId, props.courseName, props.lessonUrl, props.modules, props.meta, props.feedbackUrl]);

  return (
    <>
      {!canhSan && (
        <div className="gh-cho" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="gh-cho-phong" src="/goc-hoc/room.webp"
            srcSet="/goc-hoc/room-1024.webp 1024w, /goc-hoc/room-1600.webp 1600w, /goc-hoc/room.webp 2752w"
            sizes="(max-width: 820px) 100vw, 179vh"
            alt=""
            fetchPriority="high"
          />
          <div className="gh-cho-toi" />
        </div>
      )}
      <div ref={hostRef} data-tv-surface="" />
    </>
  );
}
