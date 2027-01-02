import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import test from 'node:test';

import { EDITOR_LOAD_TIMEOUT_MS, editorLoadPhase } from '../../src/lib/editor-load-gate.ts';

const fresh = { mounted: false, rejected: false, elapsedMs: 0 };

test('vừa mở trang thì còn đang tải, chưa kết luận gì', () => {
  assert.equal(editorLoadPhase(fresh), 'loading');
});

test('Monaco mount được thì sẵn sàng', () => {
  assert.equal(editorLoadPhase({ ...fresh, mounted: true, elapsedMs: 800 }), 'ready');
});

test('chờ chưa tới trần thì vẫn là đang tải', () => {
  assert.equal(editorLoadPhase({ ...fresh, elapsedMs: EDITOR_LOAD_TIMEOUT_MS - 100 }), 'loading');
});

test('chờ đúng tới trần là hỏng (so sánh >=, không phải >)', () => {
  assert.equal(editorLoadPhase({ ...fresh, elapsedMs: EDITOR_LOAD_TIMEOUT_MS }), 'failed');
});

test('chờ quá trần là hỏng', () => {
  assert.equal(editorLoadPhase({ ...fresh, elapsedMs: 60_000 }), 'failed');
});

test('loader.init() từ chối thì hỏng NGAY, không chờ hết trần', () => {
  assert.equal(editorLoadPhase({ ...fresh, rejected: true, elapsedMs: 300 }), 'failed');
});

test('đã mount rồi thì lời từ chối muộn KHÔNG giật editor khỏi tay người dùng', () => {
  assert.equal(editorLoadPhase({ mounted: true, rejected: true, elapsedMs: 300 }), 'ready');
});

test('đã mount rồi thì chờ quá trần cũng vẫn sẵn sàng', () => {
  assert.equal(editorLoadPhase({ mounted: true, rejected: false, elapsedMs: 99_999 }), 'ready');
});

test('trần riêng được tôn trọng', () => {
  assert.equal(editorLoadPhase({ ...fresh, elapsedMs: 2_000, timeoutMs: 1_000 }), 'failed');
  assert.equal(editorLoadPhase({ ...fresh, elapsedMs: 2_000, timeoutMs: 5_000 }), 'loading');
});

test('đồng hồ chạy lùi (elapsed âm) thì KHÔNG kết luận hỏng', () => {
  assert.equal(editorLoadPhase({ ...fresh, elapsedMs: -5_000 }), 'loading');
});

test('elapsed là NaN thì KHÔNG kết luận hỏng', () => {
  assert.equal(editorLoadPhase({ ...fresh, elapsedMs: Number.NaN }), 'loading');
});

test('elapsed là Infinity thì KHÔNG kết luận hỏng', () => {
  assert.equal(editorLoadPhase({ ...fresh, elapsedMs: Number.POSITIVE_INFINITY }), 'loading');
});

test('trần rác (0, âm, NaN, Infinity) rơi về trần mặc định thay vì hỏng ngay', () => {
  for (const timeoutMs of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(editorLoadPhase({ ...fresh, elapsedMs: 0, timeoutMs }), 'loading');
    assert.equal(
      editorLoadPhase({ ...fresh, elapsedMs: EDITOR_LOAD_TIMEOUT_MS, timeoutMs }),
      'failed',
    );
  }
});

test('trần là 25 giây — đổi số thì phải đổi cả chú thích giải thích vì sao', () => {
  assert.equal(EDITOR_LOAD_TIMEOUT_MS, 25_000);
});

test('/ide chỉ nạp sẵn Python SAU khi trình soạn thảo ngã ngũ', () => {
  const ide = readFileSync(new URL('../../src/app/ide/IdeClient.tsx', import.meta.url), 'utf8');
  assert.equal((ide.match(/warmIdeRunner\(\)/g) ?? []).length, 1, 'chỉ một chỗ được nạp sẵn');
  assert.match(ide, /const editorSettled = editorPhase !== 'loading';/);
  assert.match(ide, /if \(editorSettled\) warmIdeRunner\(\);/);
});

