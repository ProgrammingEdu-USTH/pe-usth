import type { Metadata } from 'next';
import { BookshelfHubView } from '@/components/bookshelf/BookshelfHubView';
import BookshelfExtras from '@/components/bookshelf/BookshelfExtras';
import LofiDarkPageShell from '@/components/ui/LofiDarkPageShell';

export const metadata: Metadata = {
  title: 'Tủ sách khoá học — Programming EDU',
  description: 'Chọn khoá học Python, SQL hoặc Machine Learning trên kệ sách Lofi.',
};

/** Lớp giao diện thiên văn của Tủ sách; người dùng lofi không khớp luật nào trong đó. */
const CSS_THIEN_VAN = ['/static/css/bookshelf-thien-van.css'];

export default function BookshelfPage() {
  return (
    <LofiDarkPageShell css={CSS_THIEN_VAN}>
      <BookshelfHubView />
      <BookshelfExtras />
    </LofiDarkPageShell>
  );
}
