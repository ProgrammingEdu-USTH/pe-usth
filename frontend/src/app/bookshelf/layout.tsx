import type { ReactNode } from 'react';

import { BookStage } from '@/components/bookshelf/BookStage';
import { isChristmasSeason } from '@/lib/snow/season';

export const revalidate = 21600;

export default function BookshelfLayout({ children }: { children: ReactNode }) {
  return <BookStage christmas={isChristmasSeason(new Date())}>{children}</BookStage>;
}
