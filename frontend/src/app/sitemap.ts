import type { MetadataRoute } from 'next';

import { BOOKSHELF_COURSES } from '@/components/bookshelf/bookshelf-catalog';

const SITE = 'https://www.programmingedu.io.vn';

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ['/', '/lo-trinh', '/lo-trinh/backend', '/bookshelf', ...BOOKSHELF_COURSES.map((c) => `/bookshelf/${c.slug}`), '/ide'];
  return paths.map((path) => ({ url: SITE + path }));
}
