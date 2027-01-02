import { withAssetVersion } from '@/lib/assetVersion';

const RANK: Record<string, number> = {
  'edu-fonts.css': 5,
  'lesson.css': 22,
  'chatbot.css': 24,
  'edu-theme.css': 40,
  'edu-lesson.css': 44,
  'edu-card.css': 47,
  'studio-tokens.css': 50,
  'theme-thien-van.css': 55,
  'goc-hoc-lesson.css': 56,
  'phong-thien-van.css': 57,
  'bookshelf-thien-van.css': 57,
  'lo-trinh-thien-van.css': 57,
  'edu-responsive.css': 60,
};
const DEFAULT_RANK = 30;

const RESPONSIVE_CSS = '/static/css/edu-responsive.css';

const TOKENS_CSS = '/static/css/studio-tokens.css';

const THEME_CSS = '/static/css/theme-thien-van.css';

const FONTS_CSS = '/static/css/edu-fonts.css';

export function cssPrecedence(href: string): string {
  const file = href.split('/').pop() || href;
  const rank = RANK[file] ?? DEFAULT_RANK;
  return `pe${String(rank).padStart(3, '0')}`;
}

export const ALL_PRECEDENCES: string[] = Array.from(
  new Set([...Object.values(RANK), DEFAULT_RANK]),
)
  .sort((a, b) => a - b)
  .map((r) => `pe${String(r).padStart(3, '0')}`);

export default function PageStyles({ hrefs }: { hrefs: string[] }) {
  const co = (f: string, ds: string[]) => (ds.includes(f) ? ds : [...ds, f]);
  const all = co(RESPONSIVE_CSS, co(THEME_CSS, co(TOKENS_CSS, co(FONTS_CSS, hrefs))));
  return (
    <>
      {all.map((href) => (
        <link
          key={href}
          rel="stylesheet"
          href={withAssetVersion(href)}
          precedence={cssPrecedence(href)}
        />
      ))}
    </>
  );
}
