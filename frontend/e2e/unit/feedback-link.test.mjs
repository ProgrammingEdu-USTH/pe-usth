import { test } from 'node:test';
import assert from 'node:assert/strict';

import { FEEDBACK_FORM_URL, feedbackFormHref, feedbackHref, lessonFeedbackHref } from '../../src/lib/feedback-link.ts';

test('chưa đặt biến môi trường thì KHÔNG hiện thẻ', () => {
  assert.equal(feedbackHref(undefined), null);
  assert.equal(feedbackHref(null), null);
  assert.equal(feedbackHref(123), null);
  assert.equal(feedbackHref({}), null);
});

test('chuỗi rỗng hoặc chỉ có khoảng trắng cũng là chưa đặt', () => {
  for (const raw of ['', ' ', '   ', '\t', '\n', ' \t\n ']) {
    assert.equal(feedbackHref(raw), null, JSON.stringify(raw));
  }
});

test('javascript: không bao giờ được vào href', () => {
  const bad = [
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    '  javascript:alert(document.cookie)  ',
    'java\nscript:alert(1)',
    'java\tscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
  ];
  for (const raw of bad) assert.equal(feedbackHref(raw), null, JSON.stringify(raw));
});

test('chuỗi rác không phải URL thì không hiện, KHÔNG ném lỗi (trang phải còn sống)', () => {
  const bad = [
    'chưa có link',
    'docs.google.com/forms/d/e/abc/viewform',
    '/forms/viewform',
    '//docs.google.com/forms',
    'https://',
    'http://',
    '<đặt link form ở đây>',
  ];
  for (const raw of bad) assert.equal(feedbackHref(raw), null, JSON.stringify(raw));
});

test('URL Google Form thật thì hiện thẻ, giữ nguyên địa chỉ', () => {
  const url =
    'https://docs.google.com/forms/d/e/1FAIpQLSd8kXqB7mN2pZvR4tYw9uE3gHjL6cA0sVnKx1QbTfO5iMdUeW/viewform';
  assert.equal(feedbackHref(url), url);
  assert.equal(feedbackHref(`  ${url}  `), url);
  assert.equal(feedbackHref(`\n${url}\n`), url);
  assert.equal(feedbackHref(` ${url}`), url);
  assert.equal(feedbackHref(`﻿${url} `), url);
  const withQuery = `${url}?usp=sf_link`;
  assert.equal(feedbackHref(withQuery), withQuery);
  assert.equal(feedbackHref('https://forms.gle/aBcDeFgHiJkLmNoP'), 'https://forms.gle/aBcDeFgHiJkLmNoP');
  assert.equal(feedbackHref('http://example.test/form'), 'http://example.test/form');
});

test('góp ý trong bài mang theo mã bài, chưa có form riêng thì dùng form chung', () => {
  const mau = 'https://docs.google.com/forms/d/e/x/viewform?entry.1={bai}';
  assert.equal(
    lessonFeedbackHref('python_advanced PD01', mau),
    'https://docs.google.com/forms/d/e/x/viewform?entry.1=python_advanced%20PD01',
  );
  assert.equal(new URL(lessonFeedbackHref('a&entry.2=b#c', mau)).searchParams.get('entry.2'), null);
  assert.equal(lessonFeedbackHref('PD01', undefined), feedbackFormHref());
  assert.equal(lessonFeedbackHref('PD01', ''), null);
  assert.equal(lessonFeedbackHref('PD01', 'javascript:alert(1)'), null);
});

test('FEEDBACK_FORM_URL qua được feedbackHref', () => {
  const href = feedbackHref(FEEDBACK_FORM_URL);
  assert.ok(href, `hằng không qua được feedbackHref: ${FEEDBACK_FORM_URL}`);
  assert.match(href, /^https:\/\/(docs\.google\.com\/forms|forms\.gle)\//);
});

test('không đặt biến môi trường thì feedbackFormHref() trả về hằng', () => {
  delete process.env.NEXT_PUBLIC_FEEDBACK_URL;
  assert.equal(feedbackFormHref(), feedbackHref(FEEDBACK_FORM_URL));
});

test('biến đặt chuỗi rỗng là CỐ Ý tắt nút, không rơi về hằng', () => {
  process.env.NEXT_PUBLIC_FEEDBACK_URL = '';
  assert.equal(feedbackFormHref(), null);
  delete process.env.NEXT_PUBLIC_FEEDBACK_URL;
});

test('cả trang chủ lẫn Tủ sách đều gọi feedbackFormHref(), không tự đọc env', async () => {
  const { readFileSync } = await import('node:fs');
  for (const f of [
    '../../src/app/page.tsx',
    '../../src/components/bookshelf/BookshelfExtras.tsx',
  ]) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.match(src, /feedbackFormHref\(\)/, `${f} không gọi feedbackFormHref()`);
    assert.doesNotMatch(
      src,
      /process\.env\.NEXT_PUBLIC_FEEDBACK_URL/,
      `${f} tự đọc env — hai trang sẽ lệch nhau khi luật đổi`,
    );
  }
});
