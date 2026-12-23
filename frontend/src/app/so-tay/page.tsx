import type { Metadata } from 'next';

import PageStyles from '@/components/PageStyles';
import SoTayView from '@/components/so-tay/SoTayView';
import { LofiRoomTopBar } from '@/components/ui';
import LofiDarkPageShell from '@/components/ui/LofiDarkPageShell';
import { DU_AN_NHO } from '@/lib/du-an/nho';
import type { DeLa } from '@/lib/ky-nang/ky-nang';
import type { TenMuc } from '@/lib/ky-nang/so-tay';
import { giaoTrinh } from '@/lib/lo-trinh/giao-trinh';

import { DE } from '../../../public/goc-hoc/may-tinh/arena/de-theo-bai.js';

export const metadata: Metadata = {
  title: 'Sổ tay',
  description: 'Hai điều tách riêng: những bài Python bạn đã đi qua, và những việc bạn đã tự viết mã làm được.',
};

/** Phần Python nền tảng: PY01 tới PY18. Các phần sau chưa có đề ngoài bài học nên chưa có sổ. */
const NEN = /^PY\d\d$/;
const ARENA = '/goc-hoc/may-tinh/arena.html#muc=';

/* Tệp đề nặng vì mang cả lời giải: trang đọc nó lúc dựng ở máy chủ và chỉ gửi xuống mã, tên và các bài cần có. */
export default function SoTayPage() {
  const de: DeLa[] = (DE as unknown as DeLa[]).map(({ ma, bai, can, ten }) => ({ ma, bai, can, ten }));
  const bai = giaoTrinh().python_advanced.module.flat().filter((b) => NEN.test(b.code)).map(({ code, no, ten }) => ({ ma: code, no, ten }));
  const ten: TenMuc = Object.fromEntries([
    ...de.flatMap((d) => ['viet', 'bat'].map((loai) => [`dau-truong:${loai}/${d.ma}`, { ten: d.ten, href: `${ARENA}${loai}/${d.ma}` }])),
    ...DU_AN_NHO.flatMap((d) => d.ham.map((h) => [`playground:${d.id}/${h.ten}`, { ten: d.ten, href: `/du-an/${d.id}` }])),
    ...bai.map((b) => [`bai-hoc:python_advanced/${b.ma}/s4-sandbox`, { ten: b.ten, href: `/lesson/python_advanced?lesson=${b.no - 1}` }]),
  ]);
  return (
    <LofiDarkPageShell>
      <PageStyles hrefs={['/static/css/so-tay-tokens.css']} />
      <LofiRoomTopBar activeTab="practice" />
      <SoTayView bai={bai} de={de} ten={ten} />
    </LofiDarkPageShell>
  );
}
