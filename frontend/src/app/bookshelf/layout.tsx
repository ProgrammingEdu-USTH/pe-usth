import type { ReactNode } from 'react';

import { BookStage } from '@/components/bookshelf/BookStage';
import { isChristmasSeason } from '@/lib/snow/season';

/** Trang dựng tĩnh nhưng mùa thì đổi: dựng lại sau mỗi sáu giờ để cảnh Giáng Sinh tự tới và tự đi. */
export const revalidate = 21600;

/** Sân khấu chung cho kệ và từng cuốn sách: cuốn đang bay và tuyết phải sống qua lúc đổi trang. */
export default function BookshelfLayout({ children }: { children: ReactNode }) {
  return <BookStage christmas={isChristmasSeason(new Date())}>{children}</BookStage>;
}
