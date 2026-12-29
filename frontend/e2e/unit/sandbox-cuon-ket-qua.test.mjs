import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import { doCuonKetQua } from '../../src/lib/ide-output-scroll.ts';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const doc = (...p) => readFileSync(join(GOC, ...p), 'utf8');
const boChuThich = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ');

test('cuộn: số đo thật 390×844 — ô ở 780–918, thanh dưới từ 755 ⇒ phải kéo để lộ 120px đầu ô', () => {
  const delta = doCuonKetQua(780, 918, 755);
  assert.ok(delta > 0, 'ô nằm sau thanh dưới mà không kéo');
  assert.ok(780 - delta + 120 <= 755 + 1e-9, `kéo ${delta}px vẫn chưa lộ đủ 120px đầu ô`);
  assert.equal(780 - delta + 120, 755);
});

test('cuộn: ô đã lọt trong màn thì KHÔNG kéo (không giật người đã tự cuộn)', () => {
  assert.equal(doCuonKetQua(300, 500, 755), 0);
  assert.equal(doCuonKetQua(600, 900, 755), 0, '155px đầu ô đã thấy, đủ ngưỡng 120');
});

test('cuộn: ô thấp hơn ngưỡng thì thấy trọn là đủ; ô cao hơn màn vẫn chỉ lộ phần đầu', () => {
  const nho = doCuonKetQua(760, 820, 755);
  assert.equal(760 - nho + 60, 755);
  const cao = doCuonKetQua(800, 2800, 755);
  assert.equal(800 - cao + 120, 755);
});

test('cuộn: không kéo ngược (ô nằm TRÊN màn → 0, không số âm)', () => {
  assert.equal(doCuonKetQua(-400, -100, 755), 0);
  assert.ok(doCuonKetQua(-30, 40, 755) >= 0);
});

test('SandboxEditor: cuộn khi `running` đi true→false, đo đáy bằng thanh dưới, tôn trọng giảm chuyển động', () => {
  const ma = boChuThich(doc('src', 'components', 'lesson-chrome', 'exercises', 'SandboxEditor.tsx'));
  assert.match(ma, /import \{ doCuonKetQua \} from '@\/lib\/ide-output-scroll'/);
  assert.match(ma, /dangChayRef\.current && !running/, 'phải cuộn khi chạy VỪA XONG, không khi đang chạy');
  assert.match(ma, /dangChayRef\.current = running/);
  assert.match(ma, /querySelector\('\[data-thanh-duoi\]'\)/);
  assert.match(ma, /getBoundingClientRect\(\)\.top : window\.innerHeight/);
  assert.match(ma, /prefers-reduced-motion: reduce/);
  assert.match(ma, /behavior: giamChuyenDong \? 'auto' : 'smooth'/);
  assert.match(ma, /<div ref=\{ketQuaRef\} className=\{stale \? styles\.staleResult : undefined\}>/);
  assert.doesNotMatch(ma, /onClick=\{[^}]*scrollBy/, 'cuộn ở lúc bấm Chạy');
});

test('LessonChrome: thanh dưới mang data-thanh-duoi (SandboxEditor đo nó)', () => {
  const ma = boChuThich(doc('src', 'components', 'lesson-chrome', 'LessonChrome.tsx'));
  assert.match(ma, /<footer className=\{styles\.bottomBar\} data-thanh-duoi=""/);
});

test('mẹo phím Tab đứng SAU hàng nút: nó biến mất lúc ô mất focus nên không được đẩy nút "Chạy thử"', () => {
  const goc = join(GOC, 'src', 'components', 'lesson-chrome', 'exercises');
  const tsx = readFileSync(join(goc, 'SandboxEditor.tsx'), 'utf8');
  const css = readFileSync(join(goc, 'exercises.module.css'), 'utf8');
  const nut = tsx.indexOf('className={styles.runRow}');
  const meo = tsx.indexOf('className={styles.editorHint}');
  assert.ok(nut > 0 && meo > nut, 'mẹo quay lại đứng trên hàng nút: cú bấm "Chạy thử" đầu tiên sẽ bị nuốt');
  assert.match(css, /\.codeCard:focus-within ~ \.editorHint \{/);
});

