// Lỗi giao diện chỉ thấy khi dựng cả trang ở khổ điện thoại 390×664 (chiều cao thật của trình duyệt khi còn thanh địa chỉ).
// API giả bằng `page.route`, dữ liệu bài lấy từ bản dựng thật: 0 lượt gọi tới production, không tạo tài khoản khách.
//   cd frontend && npx playwright test -c e2e/playwright.config.ts dien-thoai
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test, type Page, type Route } from '@playwright/test';

const API = process.env.E2E_API_URL || 'http://localhost:5000';
const ORIGIN = new URL(process.env.E2E_BASE_URL || 'http://localhost:3000').origin;

type Mcq = { mcq?: unknown[] };
type Row = { lesson_code: string; sort_order: number; title: string; xp_reward: number; content_json: { step_2?: Mcq } };
const rows: Row[] = JSON.parse(
  readFileSync(join(__dirname, '..', '..', 'scripts', 'pe-da', 'out', 'lessons.json'), 'utf8'),
).lessons;

test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });

async function giaApi(page: Page, dongY: object = {}) {
  const daHoanThanh: number[] = [];
  const cors = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Credentials': 'true' };
  await page.route(`${API}/**`, async (route: Route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS')
      return route.fulfill({
        status: 204,
        headers: { ...cors, 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'GET,POST' },
      });
    const p = new URL(req.url()).pathname;
    const tra = (body: unknown) =>
      route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
    if (p === '/api/events/consent') return tra({ ok: true, shouldAsk: false, granted: false, version: 0, ...(req.method() === 'GET' && dongY) });
    const noiDung = /\/lessons\/(\d+)\/content$/.exec(p);
    if (noiDung) {
      const r = rows.find((x) => x.sort_order === Number(noiDung[1]))!;
      return tra({ ok: true, completed: false, lesson: { title: r.title, xpReward: r.xp_reward, contentJson: r.content_json } });
    }
    const xong = /\/lessons\/(\d+)\/complete$/.exec(p);
    if (xong) {
      daHoanThanh.push(Number(xong[1]));
      return tra({ ok: true, xpGained: 15, alreadyCompleted: false, newAchievements: [] });
    }
    if (p === '/api/enrolled')
      return tra({ ok: true, enrolled: [{ id: 'python_advanced', courseId: 'python_advanced', totalLessons: rows.length }] });
    return tra({ ok: true, id: 1, role: 'user', email: 'fx@guest.local', name: 'Khách thử', access: 'fx', streak: 0 });
  });
  return daHoanThanh;
}

/** Mở PY01 ngay ở màn bài tập chấm. `traLoi`: kết quả lần chấm đầu của từng câu trắc nghiệm, thiếu mục là chưa trả lời. */
async function moBaiTap(page: Page, traLoi: boolean[], ma = 'revenue = cups * 15\n') {
  await page.addInitScript(([kq, ma]: [boolean[], string]) => {
    const done: Record<string, boolean> = {};
    const firstTry: Record<string, boolean> = {};
    kq.forEach((dung, i) => {
      firstTry[`s2-mcq-${i}`] = dung;
      if (dung) done[`s2-mcq-${i}`] = true;
    });
    localStorage.setItem(
      'pe-studio-lesson-v1:1:python_advanced:1',
      JSON.stringify({ step: 14, code: ma, done, score: { points: 0, combo: 0, bestCombo: 0, attempts: {}, firstTry } }),
    );
  }, [traLoi, ma] as [boolean[], string]);
  await page.goto('/lesson/python_advanced?lesson=0');
  await expect(page.getByLabel('Trình soạn mã Python')).toBeVisible({ timeout: 30_000 });
}

const nutChinh = (page: Page) => page.locator('[data-cta="primary"]');

test('bài tập chấm: đã trả lời sai một câu trắc nghiệm thì vẫn nộp và hoàn thành được', async ({ page }) => {
  const daHoanThanh = await giaApi(page);
  await moBaiTap(page, [false, true, true]);
  await nutChinh(page).tap();
  await expect(nutChinh(page)).toHaveText('Bài 2 →', { timeout: 90_000 });
  expect(daHoanThanh).toEqual([1]);
});

test('bài tập đạt mà lượt lưu hỏng (máy chủ khởi động lại): nút cuối bài lưu lại được, không kẹt', async ({ page }) => {
  const daHoanThanh = await giaApi(page);
  let lan = 0;
  await page.route(`${API}/api/lessons/1/complete`, (route) =>
    route.request().method() === 'POST' && lan++ === 0
      ? route.fulfill({ status: 503, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Credentials': 'true' }, body: '{}' })
      : route.fallback());
  await moBaiTap(page, [true, true, true]);
  await nutChinh(page).tap();
  await expect(nutChinh(page)).toHaveText('Lưu lại kết quả', { timeout: 90_000 });
  await expect(page.getByText(/Chưa lưu được tiến độ/)).toBeInViewport({ ratio: 1 });
  await expect(page.getByText('Bạn đã làm đạt bài tập.')).toBeVisible(); // chứ không bảo đi nộp lần nữa
  expect(daHoanThanh).toEqual([]);
  await nutChinh(page).tap();
  await expect(nutChinh(page)).toHaveText('Bài 2 →');
  expect(daHoanThanh).toEqual([1]);
});

test('bài tập chấm: còn câu chưa trả lời thì lời báo hiện ngay trên nút Nộp, không nằm dưới đáy trang', async ({ page }) => {
  await giaApi(page);
  await moBaiTap(page, [true, true]);
  await nutChinh(page).tap();
  const loi = page.getByRole('status').filter({ hasText: /Màn \d+ chưa làm xong/ });
  await expect(loi).toBeInViewport({ ratio: 1 });
  const [a, b] = await Promise.all([loi.boundingBox(), nutChinh(page).boundingBox()]);
  expect(a!.y + a!.height).toBeLessThanOrEqual(b!.y);
  // Nhãn trạng thái của ca kiểm thử là một dòng chữ, không phải một ô cao 44px trống.
  const cao = await page.getByText('• Chưa chạy').first().evaluate((el) => el.getBoundingClientRect().height);
  expect(cao).toBeLessThan(32);
});

/** Khối nằm trọn giữa thanh trên và thanh nút dưới, tức người vừa chạm nhìn thấy nó. */
async function thayTrongMan(page: Page, chu: string | RegExp) {
  const o = page.locator('main').getByText(chu).first();
  await expect(o).toBeVisible({ timeout: 90_000 });
  await expect
    .poll(async () => {
      const [r, tren, duoi] = await Promise.all([
        o.boundingBox(),
        page.locator('header').first().boundingBox(),
        page.locator('[data-thanh-duoi]').boundingBox(),
      ]);
      return r!.y >= tren!.y + tren!.height - 1 && r!.y + r!.height <= duoi!.y + 1;
    }, { message: `"${chu}" phải nằm trong tầm nhìn` })
    .toBe(true);
}

test('bài tập chấm: nộp sai thì thấy ngay ca nào sai và vì sao; dòng lỗi Python đọc được', async ({ page }) => {
  await giaApi(page);
  await moBaiTap(page, [true, true, true], 'revenue = cups * 10\n');
  await nutChinh(page).tap();
  await thayTrongMan(page, /^Đạt \d\/\d ca\./);
  await thayTrongMan(page, /Cần có .+ nhưng nhận/);

  const ma = page.getByLabel('Trình soạn mã Python');
  await expect(ma).toHaveAttribute('autocapitalize', 'off'); // không thì điện thoại gõ thành `Print`
  await ma.fill('print(abc)');
  await page.getByRole('button', { name: 'Chạy thử' }).tap();
  const dong = page.getByRole('log').getByText(/NameError/).first();
  await expect(dong).toBeVisible({ timeout: 60_000 });
  const tuongPhan = await dong.evaluate((el) => {
    const rgb = (s: string) => s.match(/[\d.]+/g)!.slice(0, 3).map(Number);
    const sang = (c: number[]) => {
      const [r, g, b] = c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    let nen: Element | null = el;
    while (nen && getComputedStyle(nen).backgroundColor === 'rgba(0, 0, 0, 0)') nen = nen.parentElement;
    const [a, b] = [sang(rgb(getComputedStyle(el).color)), sang(rgb(getComputedStyle(nen!).backgroundColor))];
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
  expect(tuongPhan).toBeGreaterThan(4.5);
});

test('bài tập chấm: mở gợi ý thì gợi ý vào màn, xem lời giải mẫu thì lấy lại được mã của mình', async ({ page }) => {
  await giaApi(page);
  await moBaiTap(page, [true, true, true], '# mã tôi đang viết\nrevenue = cups\n');
  await page.getByRole('button', { name: /Gợi ý/ }).tap();
  await thayTrongMan(page, /^💡 /);
  await page.getByRole('button', { name: /Đã hiểu, quay lại làm bài/ }).tap();
  const ma = page.getByLabel('Trình soạn mã Python');
  await expect(ma).toBeInViewport({ ratio: 0.9 });

  await page.getByRole('button', { name: 'Xem lời giải mẫu' }).tap();
  await expect(ma).not.toHaveValue(/mã tôi đang viết/);
  await page.getByRole('button', { name: /Lấy lại mã của tôi/ }).tap();
  await expect(ma).toHaveValue(/mã tôi đang viết/);

  // Xem lời giải hai lần liền: lần hai từng cất bản nháp của lời giải đè lên mã của người học.
  await page.getByRole('button', { name: 'Xem lời giải mẫu' }).tap();
  await ma.fill('# sửa thử lời giải\n');
  await page.getByRole('button', { name: 'Xem lời giải mẫu' }).tap();
  for (const ban of [/sửa thử lời giải/, /mã tôi đang viết/]) {
    await page.getByRole('button', { name: /Lấy lại mã của tôi/ }).tap();
    await expect(ma).toHaveValue(ban);
  }
});

test('bài tập vẽ hình: chạy xong thì thấy hình, còn quay lại màn thì đề bài đứng yên chứ không tự cuộn xuống hình cũ', async ({ page }) => {
  await giaApi(page);
  await moBaiTap(page, [true, true, true], 'import matplotlib.pyplot as plt\nplt.plot([1, 2])\nplt.show()\n');
  await page.evaluate(() => scrollTo(0, 130)); // chỗ người học đứng khi vừa gõ xong; từ đây hình từng nằm trọn dưới thanh nút
  await page.getByRole('button', { name: 'Chạy thử' }).tap();
  const hinh = page.getByAltText('Hình do chương trình vừa vẽ');
  await expect(hinh).toBeVisible({ timeout: 90_000 });
  // Đo hình so với thanh nút dính chứ không đo `scrollY`: trang từng cuộn 219px rồi dừng mà hình vẫn nằm trọn dưới thanh.
  const duoiHinh = async () => {
    const [h, thanh] = await Promise.all([hinh.boundingBox(), page.locator('[data-thanh-duoi]').boundingBox()]);
    return h!.y + h!.height - thanh!.y;
  };
  await expect.poll(duoiHinh, { message: 'mép dưới của hình so với thanh nút' }).toBeLessThanOrEqual(1);

  await page.getByRole('button', { name: 'Quay lại' }).tap();
  await expect(hinh).toBeHidden();
  await nutChinh(page).tap();
  await expect(hinh).toBeAttached();
  await page.waitForTimeout(800); // đủ cho một lượt cuộn mượt nếu nó lỡ chạy
  expect(await page.evaluate(() => scrollY)).toBeLessThan(20);
});

test('bài tập vẽ hình, máy nằm ngang: hình cao hơn màn thì dòng lỗi vẫn thấy, không bị cuộn qua', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await giaApi(page);
  await moBaiTap(page, [true, true, true], 'import matplotlib.pyplot as plt\nplt.plot([1, 2])\nplt.titel("a")\n');
  await page.getByRole('button', { name: 'Chạy thử' }).tap();
  await expect(page.getByAltText('Hình do chương trình vừa vẽ')).toBeAttached({ timeout: 90_000 });
  await page.waitForTimeout(800); // cuộn mượt xong
  await thayTrongMan(page, /AttributeError/);
});

test('khoá không chấm điểm: xem lời giải mẫu không bị doạ trừ điểm', async ({ page }) => {
  const tep = join(__dirname, '..', 'public', 'static', 'courses', 'machine_learning', 'lessons', '1.json');
  const { revision } = JSON.parse(readFileSync(tep, 'utf8')).contentJson;
  await page.addInitScript((revision) => {
    localStorage.setItem('pe-studio-lesson-v1:-1:machine_learning:1', JSON.stringify({ step: 99, code: '', revision }));
  }, revision);
  await page.goto('/lesson/machine_learning?lesson=0');
  await page.locator('[data-cta="back"]').tap();
  await page.getByRole('button', { name: 'Xem lời giải mẫu' }).tap();
  const bao = page.locator('[data-thanh-duoi]').getByText(/Đã chèn lời giải mẫu/);
  await expect(bao).toBeInViewport({ ratio: 1 });
  await expect(bao).not.toContainText('%');
});

test('máy không cho lưu bản nháp: câu báo đọc được ở mọi khổ, không bị cắt cùng nhãn "Tiến độ tự lưu"', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('đầy', 'QuotaExceededError');
    };
  });
  await page.goto('/lesson/database?lesson=0');
  const bao = page.locator('[data-thanh-duoi]').getByText(/Không lưu được bản nháp/);
  for (const [width, height] of [[390, 664], [820, 1180], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    await expect(bao, `${width}px`).toBeInViewport({ ratio: 1 });
    expect((await bao.boundingBox())!.width, `${width}px`).toBeGreaterThan(200);
  }
  await page.getByRole('button', { name: 'Đóng thông báo' }).tap();
  await expect(bao).toBeHidden();
});

test('máy không cho lưu bản nháp mà trang cũng đang xin đồng ý: hai khối không chồng lên bài cùng lúc', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('đầy', 'QuotaExceededError');
    };
  });
  await giaApi(page, { shouldAsk: true, version: 1 });
  await page.goto('/lesson/python_advanced?lesson=0');
  const bao = page.locator('[data-thanh-duoi]').getByText(/Không lưu được bản nháp/);
  const khong = page.getByRole('button', { name: 'Không, cảm ơn' });
  await expect(khong).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(500);
  await expect(bao).toBeHidden();
  await khong.tap();
  await expect(bao).toBeInViewport({ ratio: 1 });
});

test('bài học nằm ngang: nút chính không đè nút Quay lại, nút phụ nằm trọn trong màn', async ({ page }) => {
  await giaApi(page);
  await moBaiTap(page, [true, true, true]);
  for (const [width, height] of [[568, 320], [667, 375], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(async () => {
        const hop = (ten: RegExp) => page.locator('[data-thanh-duoi]').getByRole('button', { name: ten }).boundingBox();
        const [lui, chinh, phu] = await Promise.all([hop(/Quay lại/), hop(/Nộp/), hop(/Gợi ý/)]);
        return lui!.x + lui!.width <= chinh!.x && chinh!.x + chinh!.width <= phu!.x && phu!.x + phu!.width <= width;
      }, { message: `${width}×${height}` })
      .toBe(true);
  }
});

/** Mở một bài của khoá Python ở đúng màn `step`. Bản nháp không có `code` thì trang bỏ qua. */
async function moManHoc(page: Page, bai: number, step: number) {
  await page.addInitScript(([bai, step]) => {
    localStorage.setItem(`pe-studio-lesson-v1:1:python_advanced:${bai}`, JSON.stringify({ step, code: '' }));
  }, [bai, step]);
  await page.goto(`/lesson/python_advanced?lesson=${bai - 1}`);
  await expect(page.locator('header').getByText(new RegExp(`${step}/`))).toBeVisible({ timeout: 30_000 });
}

test('trắc nghiệm: chấm xong thì lời giải thích nằm trọn trên thanh nút', async ({ page }) => {
  await giaApi(page);
  await page.setViewportSize({ width: 360, height: 640 });
  await moManHoc(page, 1, 6);
  await page.locator('main button[aria-pressed]').first().tap();
  await nutChinh(page).tap();
  const the = page.locator('main [role="status"]').first();
  await expect
    .poll(async () => {
      const [t, duoi] = await Promise.all([the.boundingBox(), page.locator('[data-thanh-duoi]').boundingBox()]);
      return Boolean(t) && t!.y + t!.height <= duoi!.y;
    })
    .toBe(true);
});

test('bảng từng bước: thấy cột "Sau đó" mà không phải vuốt ngang', async ({ page }) => {
  await giaApi(page);
  await moManHoc(page, 81, 2);
  await page.getByRole('button', { name: /Xem từng bước/ }).first().tap();
  const o = page.locator('form', { has: page.getByRole('button', { name: 'Mở bảng' }) });
  await o.locator('input').fill('1');
  await o.getByRole('button', { name: 'Mở bảng' }).tap();
  const bang = page.getByRole('table', { name: /Từng bước chạy/ });
  await expect(bang.getByRole('cell').first()).toBeVisible();
  const tran = await bang.evaluate((el) => el.parentElement!.scrollWidth - el.parentElement!.clientWidth);
  expect(tran).toBeLessThanOrEqual(1);
});

test('màn tổng kết: chữ cách mép giấy, nhãn nút cuối nằm trên một dòng', async ({ page }) => {
  await page.goto('/lesson/database?lesson=0');
  for (let i = 0; i < 20 && !/Đánh dấu/.test(await nutChinh(page).innerText()); i++) {
    const truoc = await page.locator('header').innerText();
    await nutChinh(page).tap();
    await expect(page.locator('header')).not.toHaveText(truoc, { useInnerText: true }); // `truoc` là innerText
  }
  await expect(nutChinh(page)).toHaveText(/Đánh dấu đã hoàn thành/);
  const do_ = await page.evaluate(() => {
    const giay = document.querySelector('[data-gh-page]')!;
    const mep = giay.getBoundingClientRect().left + parseFloat(getComputedStyle(giay).borderLeftWidth);
    const o = document.querySelector('[data-gh-pair] textarea')!.getBoundingClientRect();
    const nut = document.querySelector('[data-cta="primary"]')!;
    const chu = document.createRange();
    chu.selectNodeContents(nut);
    return { le: o.left - mep, soDong: new Set([...chu.getClientRects()].map((r) => Math.round(r.top))).size };
  });
  expect(do_.le).toBeGreaterThanOrEqual(12);
  expect(do_.soDong).toBe(1);
});

// Nút tuyết chỉ có trong mùa, và chính nó lấy mất chỗ của dải mục.
const MUA_TUYET = new Date('2026-12-24T12:00:00+07:00');

test('thanh trên các trang trong phòng: thấy mục đang mở, không mục nào chui dưới nút tuyết', async ({ page }) => {
  await page.clock.setFixedTime(MUA_TUYET);
  for (const [duong, muc] of [
    ['/lo-trinh', 'Lộ trình'],
    ['/bookshelf', 'Khoá học'],
    ['/du-an/bao-cao-doanh-thu', 'Lộ trình'],
  ]) {
    await page.goto(duong, { waitUntil: 'domcontentloaded' });
    const dai = page.getByRole('navigation', { name: 'Các khu trong phòng' });
    await expect(page.getByRole('switch', { name: 'Tuyết rơi' })).toBeVisible();
    await expect(dai).toHaveAttribute('data-khuat', 'hai');
    await expect
      .poll(async () => {
        const [k, m] = await Promise.all([dai.boundingBox(), dai.getByText(muc, { exact: true }).boundingBox()]);
        return Math.abs(m!.x + m!.width / 2 - (k!.x + k!.width / 2));
      }, { message: `${duong}: "${muc}" phải nằm giữa dải` })
      .toBeLessThan(3);
    const [k, t] = await Promise.all([dai.boundingBox(), page.getByRole('switch', { name: 'Tuyết rơi' }).boundingBox()]);
    expect(k!.x + k!.width, duong).toBeLessThanOrEqual(t!.x);
    expect(await dai.evaluate((el) => getComputedStyle(el).fontFamily), duong).toMatch(/sans-serif/);
  }
});

test('đăng ký: nút tuyết không đè lên thẻ', async ({ page }) => {
  await page.clock.setFixedTime(MUA_TUYET);
  await page.goto('/register');
  const nut = page.getByRole('switch', { name: 'Tuyết rơi' });
  await expect(nut).toBeVisible();
  const de = await nut.evaluate((el) => {
    const a = el.getBoundingClientRect();
    const b = document.querySelector('form')!.parentElement!.getBoundingClientRect();
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  });
  expect(de).toBe(false);
});

/** Góc học của một người đã xong 3 bài, đứng hạng 11. Số lấy từ route gộp giả nên không cần backend. */
async function moGocHoc(page: Page, hash = '') {
  await giaApi(page);
  const cors = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Credentials': 'true' };
  await page.route(`${API}/api/me/overview`, (route) =>
    route.request().method() === 'OPTIONS'
      ? route.fallback()
      : route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: cors,
          body: JSON.stringify({
            enrolled: [{ courseId: 'python_advanced', id: 'python_advanced', completedLessonNumbers: [1, 2, 3], totalLessons: rows.length }],
            xp: 45,
            name: 'Khách thử',
            achievements: [],
            leaderboard: {
              entries: Array.from({ length: 11 }, (_, i) => ({ rank: i + 1, name: `Học viên ${i + 1}`, value: 200 - i * 10, is_me: i === 10 })),
            },
          }),
        }),
  );
  await page.addInitScript(() => {
    sessionStorage.setItem('pe-goc-hoc-da-mo-dau', '1');
    localStorage.setItem('pe_access', 'fx');
  });
  await page.goto(`/${hash}`);
  await expect(page.locator('#app')).not.toHaveClass(/intro/, { timeout: 15_000 });
}

test('Góc học, tờ lịch: nằm trọn trong màn, chạm để đóng không bị đưa vào bài học, Back chỉ đóng lịch', async ({ page }) => {
  await moGocHoc(page);
  // Chỗ thẻ "Bắt đầu học" đứng khi chưa mở lịch: đó là chỗ ngón tay hay chạm để đóng.
  const the = (await page.locator('.hero').boundingBox())!;
  const moLich = async () => {
    await page.getByRole('button', { name: /^Lịch/ }).dispatchEvent('click');
    await expect(page.locator('#calPop')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('#calPop')).toHaveCSS('opacity', '1');
  };
  await moLich();
  await expect(page.locator('.pcal')).toBeInViewport({ ratio: 0.99 });
  await expect(page.locator('.pcal .bnote svg')).toHaveCSS('width', '30px');
  await expect(page.locator('#calPop')).toBeInViewport({ ratio: 0.99 });
  // Hiện xong mới nhận cú chạm: chờ hết hoạt ảnh của hộp chữ.
  await page.locator('#calPop').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  await page.touchscreen.tap(the.x + the.width / 2, the.y + 6);
  await expect(page.locator('#calPop')).toBeHidden({ timeout: 10_000 });
  await expect(page.locator('#app')).not.toHaveClass(/away/, { timeout: 10_000 });
  expect(new URL(page.url()).pathname).toBe('/');

  await moLich();
  await page.locator('#calPop').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  await page.evaluate(() => history.back());
  await expect(page.locator('#calPop')).toBeHidden({ timeout: 10_000 });
  expect(new URL(page.url()).pathname).toBe('/');

  // Vào thẳng bằng địa chỉ có sẵn #calendar: đóng lịch không được lùi ra trang trước đó.
  await page.goto('/lo-trinh');
  await page.goto('/#calendar');
  await moLich();
  await page.locator('#calX').click();
  await expect(page.locator('#app')).not.toHaveClass(/away/, { timeout: 10_000 });
  expect(new URL(page.url()).pathname).toBe('/');

  // Nhấc cốc cà phê thì cột nút vẫn hiện nguyên, nên vẫn phải bấm được.
  await page.getByRole('button', { name: /^Cốc cà phê/ }).dispatchEvent('click');
  await expect(page.locator('#app')).toHaveClass(/away/);
  // Đọc MỘT lần: `toHaveCSS` tự thử lại tới 5 giây, đủ để cốc về chỗ và luật sai cũng thành đúng.
  expect(await page.locator('#side').evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('auto');
  await page.locator('#side').getByRole('button', { name: /Ôn tập/ }).dispatchEvent('click');
  await expect(page.locator('#page')).toHaveClass(/live/, { timeout: 15_000 });
});

test('Góc học, máy bật giảm chuyển động: chạm để đóng lịch không mở bài học nằm dưới ngón tay', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await moGocHoc(page);
  const the = (await page.locator('.hero').boundingBox())!;
  await page.getByRole('button', { name: /^Lịch/ }).dispatchEvent('click');
  await expect(page.locator('#calPop')).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(200);
  // Ngón tay thật đè chừng 100 ms. `tap()` nhấc ngay nên không bao giờ thấy lỗi này.
  const cdp = await page.context().newCDPSession(page);
  const cham = { x: the.x + the.width / 2, y: the.y + 6 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [cham] });
  await page.waitForTimeout(110);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.locator('#calPop')).toBeHidden();
  await page.waitForTimeout(500); // đủ cho trang kịp chuyển nếu cú chạm lọt xuống
  expect(new URL(page.url()).pathname).toBe('/');
  await page.touchscreen.tap(cham.x, cham.y); // chỉ nuốt đúng một cú: cú sau vẫn phải ăn
  await expect(page).toHaveURL(/\/lesson\//);
});

test('Góc học trên máy tính: bấm vào cốc đang nhấc không mở trang khác, chuột phải đóng lịch không nuốt phím Enter', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false })).newPage();
  await moGocHoc(page);
  const phong = page.locator('#app');
  await page.getByRole('button', { name: /^Cốc cà phê/ }).dispatchEvent('click');
  await expect(phong).toHaveClass(/away/);
  await page.waitForTimeout(1_800); // cốc đã ở giữa màn, đằng sau nó là quầy Quán Mây
  await page.mouse.click(637, 444);
  await expect(phong).not.toHaveClass(/away/, { timeout: 10_000 });
  await page.waitForTimeout(1_500); // đủ cho máy quay lia xong rồi chuyển trang, nếu cú bấm được hẹn lại
  expect(new URL(page.url()).pathname).toBe('/');

  await page.getByRole('button', { name: /^Lịch/ }).dispatchEvent('click');
  await expect(page.locator('#calPop')).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(600);
  await page.mouse.click(30, 780, { button: 'right' });
  await expect(phong).not.toHaveClass(/away/, { timeout: 10_000 });
  await page.waitForTimeout(600);
  await page.locator('#side').getByRole('button', { name: /Ôn tập/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#page')).toHaveClass(/live/, { timeout: 10_000 });
  await page.context().close();
});

test('Góc học: ghi chú nằm trọn trong màn và đóng được, bật nhạc thì có nút tắt', async ({ page }) => {
  await moGocHoc(page);
  // Khung phòng không cuộn được, kể cả bằng lệnh: nó từng trượt ngang và đẩy cả cột nút ra ngoài màn (ca này đỏ chập chờn).
  expect(await page.locator('#app').evaluate((el) => {
    el.scrollLeft = 300;
    el.scrollTop = 300;
    return [el.scrollLeft, el.scrollTop];
  })).toEqual([0, 0]);
  await page.getByRole('button', { name: 'Ghi chú trên bàn' }).tap();
  const hop = (await page.locator('#notePop').boundingBox())!;
  expect(hop.x).toBeGreaterThanOrEqual(0);
  expect(hop.x + hop.width).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: 'Đóng ghi chú' }).tap();
  await expect(page.locator('#notePop')).toHaveCSS('opacity', '0');
  await page.getByRole('button', { name: /^Loa/ }).dispatchEvent('click');
  const tat = page.getByRole('button', { name: 'Tắt nhạc lofi', exact: true });
  await expect(tat).toBeInViewport({ ratio: 1 });
  await tat.tap();
  await expect(tat).toBeHidden();
});

test('Góc học, bảng xếp hạng: thấy được nhiều dòng chứ không phải một vạch trắng', async ({ page }) => {
  await moGocHoc(page, '#phone');
  await page.locator('[data-pt="rank"]').tap();
  const soDong = () =>
    page.evaluate(() => {
      const v = document.querySelector('#pvRank')!.getBoundingClientRect();
      const me = document.querySelector('#pvRank .me')!.getBoundingClientRect();
      const day = Math.min(v.bottom, me.top, innerHeight);
      return [...document.querySelectorAll('#pvRank .lb li')].filter((li) => {
        const r = li.getBoundingClientRect();
        return r.top >= v.top && r.bottom <= day && getComputedStyle(li.parentElement!).overflowY !== 'auto';
      }).length;
    });
  await expect.poll(soDong).toBeGreaterThanOrEqual(3);
});

test('Góc học, màn Ôn tập: nói đề ôn ở đâu, bấm được vào bài đã xong, không bị trang giấy che khi giảm chuyển động', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await moGocHoc(page);
  await page.locator('[data-go="practice"]').tap();
  await expect(page.getByText(/Đề ôn nằm ở màn cuối của bài đã xong/)).toBeInViewport();
  await expect(page.locator('#flip')).toBeHidden();
  await expect(page.locator('.pclone')).toHaveCount(0);
  await expect(page.locator('#practice a[href*="/lesson/python_advanced?lesson=0"], .spread a[href*="lesson=0"]').first()).toBeVisible();
});

test('đăng ký khi bàn phím đang mở: phím "Tiếp" sang ô kế, sai ô nào thì về ô đó và đọc được câu lỗi', async ({ page }) => {
  await giaApi(page);
  await page.goto('/register');
  await page.waitForLoadState('networkidle');
  await page.setViewportSize({ width: 390, height: 340 }); // phần màn còn thấy khi bàn phím mở
  const ten = page.getByLabel('Họ và tên');
  const dinhDanh = page.getByLabel('Email hoặc số điện thoại');
  await expect(ten).toHaveAttribute('enterkeyhint', 'next');
  await ten.fill('Lan');
  await ten.press('Enter');
  await expect(dinhDanh).toBeFocused();

  await dinhDanh.fill('12345');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('matkhau123');
  const nhapLai = page.getByLabel('Xác nhận mật khẩu', { exact: true });
  await nhapLai.fill('matkhau123');
  await nhapLai.press('Enter');
  await expect(dinhDanh).toBeFocused();
  await expect(dinhDanh).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('main').getByRole('alert').filter({ hasText: /phải có 10 số/ })).toBeInViewport({ ratio: 1 });

  const phong = (o: ReturnType<Page['locator']>) => o.evaluate((el) => getComputedStyle(el).fontFamily);
  expect(await phong(page.getByRole('heading', { level: 1 }))).toBe(await phong(page.getByRole('link', { name: /Học không cần tài khoản/ })));
});

/** Mở một app của Máy tính Góc học. Máy chủ coi như đang tắt: phòng luyện và Bàn thí nghiệm vẫn phải dùng được. */
async function moMayTinh(page: Page, app: 'arena' | 'project') {
  await page.route(`${API}/**`, (r) => r.abort());
  await page.goto('/may-tinh');
  const may = page.frameLocator('iframe[title="Máy tính Góc học"]');
  await may.locator(`.ic[data-app="${app}"]`).tap();
  return app === 'arena' ? page.frameLocator('iframe[title="Đấu trường"]') : may;
}

for (const [ten, width, height] of [['dọc 390×664', 390, 664], ['ngang 667×375', 667, 375]] as const) {
  test(`Đoán kết quả, ${ten}: bốn đáp án nằm trong màn và trông như nút bấm`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const dau = await moMayTinh(page, 'arena');
    await dau.locator('[data-lam="loai"][data-id="doan"]').tap();
    await dau.locator('#arVao').tap();
    const dapAn = dau.locator('.qz-opt');
    await expect(dapAn).toHaveCount(4);
    for (const o of await dapAn.all()) await expect(o).toBeInViewport({ ratio: 1 });
    await expect(dapAn.first()).toHaveCSS('border-top-width', /^[1-9]/);
  });
}

test('Đấu trường: Back giữa trận thì hỏi lại rồi mới đóng, vẫn ở trang máy tính; đề khác không mở ra bài dở của đề cũ', async ({ page }) => {
  let dau = await moMayTinh(page, 'arena');
  await dau.locator('[data-lam="loai"][data-id="viet"]').tap(); // mở đầu là "Bắt lỗi", kiểu trận chưa có ô soạn mã
  await dau.locator('#arVao').tap();
  await dau.locator('#arCode').fill('gia = "bai do dang"');
  await page.goBack();
  await expect(dau.getByText(/Bấm lần nữa để rời/)).toBeVisible();
  await expect(dau.locator('#arCode')).toBeVisible();
  await page.goBack();
  await expect(page.locator('iframe[title="Đấu trường"]')).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe('/may-tinh');

  await page.reload();
  dau = await moMayTinh(page, 'arena');
  await expect(dau.locator('[data-lam="lam-tiep"]')).toBeVisible(); // bài dở không mất, nhưng người chơi quyết có làm tiếp không
  await dau.locator('[data-lam="de-khac"]').tap();
  await dau.locator('[data-lam="loai"][data-id="viet"]').tap();
  await dau.locator('#arVao').tap();
  await expect(dau.locator('#arVao')).toHaveText('Bài làm dở sẽ mất. Bấm lần nữa'); // vào trận mới là bỏ bài dở: hỏi lại một lần
  await page.waitForTimeout(400);
  await dau.locator('#arVao').tap();
  await expect(dau.locator('#arCode')).toBeVisible();
  await expect(dau.locator('#arCode')).not.toHaveValue(/bai do dang/);
});

test('Đấu trường mất mạng lúc mở: Back vẫn đóng được trang lỗi, không kẹt', async ({ page }) => {
  await page.route('**/arena.html*', (r) => r.abort('internetdisconnected'));
  await moMayTinh(page, 'arena');
  const khung = page.locator('iframe[title="Đấu trường"]');
  await expect(khung).toHaveCount(1);
  await page.waitForTimeout(600); // khung kịp thành trang lỗi khác origin
  await page.evaluate(() => history.back());
  await expect(khung).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe('/may-tinh');
});

test('Bàn thí nghiệm: chấm xong thấy kết quả ngay, Enter giữ thụt lề, "Mã ban đầu" hỏi lại trước khi xoá bài', async ({ page }) => {
  const may = await moMayTinh(page, 'project');
  await may.locator('[data-p="1"]').tap();
  const ma = may.locator('#pcode');
  await ma.fill('for i in range(2):');
  await ma.press('Enter');
  await ma.pressSequentially('print(i)');
  await expect(ma).toHaveValue('for i in range(2):\n    print(i)');
  // Lỡ xoá hết rồi mới Enter: Ctrl+Z vẫn phải đưa bài về, vì bài tự lưu từng phím nên không còn bản nào khác.
  await ma.press('ControlOrMeta+a');
  await ma.press('Delete');
  await ma.pressSequentially('if 1:');
  await ma.press('Enter');
  for (let i = 0; i < 12 && !/print/.test(await ma.inputValue()); i++) await ma.press('ControlOrMeta+z');
  await expect(ma).toHaveValue('for i in range(2):\n    print(i)');

  await may.locator('#ptest').tap();
  await expect(may.locator('#pcon')).toContainText('ca đạt', { timeout: 40_000 });
  await expect(may.getByText('KẾT QUẢ', { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(may.getByText(/ca đạt/)).toBeInViewport();

  await may.locator('#preset').tap();
  await expect(ma).toHaveValue('for i in range(2):\n    print(i)');
  await may.locator('#preset').tap();
  await expect(ma).toHaveValue(/BANG_GIA/);
});

test('Bàn thí nghiệm: xoay ngang thì ô soạn mã đủ cao để viết, máy dọc thấp thì đủ rộng', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const may = await moMayTinh(page, 'project');
  const o = may.locator('.ped');
  await expect.poll(async () => (await o.boundingBox())?.height).toBeGreaterThanOrEqual(110);
  await page.setViewportSize({ width: 375, height: 553 });
  await expect.poll(async () => (await o.boundingBox())?.width).toBeGreaterThanOrEqual(340);
});

/** Phòng SQL, đi nhanh tới bước Viết. */
async function moVietSql(page: Page) {
  await page.goto('/lab-sql/ad01.html');
  await page.getByRole('button', { name: 'Sang bước đoán →' }).tap();
  await page.locator('#so-hang').fill('4');
  await page.locator('#so-tong').fill('200');
  await page.getByRole('button', { name: 'Chốt hai con số' }).tap();
  await page.getByRole('button', { name: 'Thử tự tay →' }).tap();
  await page.locator('.gat').nth(0).tap();
  await page.locator('.gat').nth(1).tap();
  await page.getByRole('button', { name: 'Tự viết lại câu này →' }).tap();
}

test('phòng SQL: chấm xong thấy kết quả ngay; đạt rồi thì nút đi tiếp ở ngay hàng nút dính', async ({ page }) => {
  await moVietSql(page);
  await page.getByRole('button', { name: 'Chấm bài' }).tap();
  const kq = page.locator('.ketqua');
  await expect(kq.locator('table')).toBeInViewport({ ratio: 1 });
  await expect(kq).not.toContainText(/null$/);

  // Bấm chạy rồi quay lại gõ ngay: kết quả về không được giật tiêu điểm khỏi ô.
  await page.evaluate(() => {
    [...document.querySelectorAll('button')].find((b) => b.textContent === 'Chạy thử')!.click();
    document.querySelector<HTMLTextAreaElement>('textarea.code')!.focus();
  });
  await expect(kq.locator('table')).toBeVisible();
  await expect(page.locator('textarea.code')).toBeFocused();

  const dapAn = await page.evaluate(() => (window as unknown as { LabSqlAd01: { DAP_AN: string } }).LabSqlAd01.DAP_AN);
  await page.locator('textarea.code').fill(dapAn);
  await page.getByRole('button', { name: 'Chấm bài' }).tap();
  await expect(kq.getByText('Đúng.')).toBeInViewport({ ratio: 1 });
  const tiep = page.getByRole('button', { name: 'Xong tập này →' });
  await expect(tiep).toBeInViewport({ ratio: 1 });

  await page.waitForTimeout(700); // nút bỏ qua cú chạm thứ hai của một lần chạm đúp
  await tiep.tap();
  const [loi, mai] = await Promise.all([page.locator('.talk').boundingBox(), page.locator('.mai').boundingBox()]);
  expect(loi!.y).toBeLessThan(mai!.y);
});

test('phòng SQL: bấm dòng ở sổ dưới cùng vẫn thấy câu phản hồi, dòng đúng đổi màu ngay', async ({ page }) => {
  await page.goto('/lab-sql/ad01.html');
  for (const d of await page.locator('tr[data-don="101"]').all()) await d.tap();
  await expect(page.locator('.vv-tin')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.vv-tin')).toContainText('2 lần thanh toán');
  await expect(page.locator('tr[data-don="101"] td').last()).toHaveCSS('background-color', 'rgb(216, 239, 217)');
});

const maHoa = (ma: string) => Buffer.from(ma, 'utf8').toString('base64url');
const oMa = (page: Page) => page.getByRole('region', { name: 'Trình soạn thảo mã Python' }).getByRole('textbox');

/** Mở /ide với một đoạn mã đã tự lưu, chờ ô soạn sẵn sàng. */
async function moIde(page: Page, ma: string) {
  await giaApi(page);
  await page.addInitScript((m) => {
    if (!sessionStorage.getItem('da-gieo')) localStorage.setItem('pe_ide_code', m);
    sessionStorage.setItem('da-gieo', '1');
  }, ma);
  await page.goto('/ide');
  await oMa(page).waitFor({ state: 'attached' });
}
const maDaLuu = (page: Page) => page.evaluate(() => localStorage.getItem('pe_ide_code'));

test('/ide: "Xem từng bước" đưa hàng nút bước vào màn', async ({ page }) => {
  await moIde(page, 'tong = 0\nfor i in range(3):\n    tong += i\nprint(tong)\n');
  await page.getByRole('button', { name: 'Xem từng bước' }).tap();
  await expect(page.getByRole('button', { name: 'Bước sau' })).toBeInViewport({ ratio: 1, timeout: 40_000 });
});

test('/ide: in nhiều rồi mới lỗi thì tên lỗi và số dòng nằm ngay đầu khung kết quả, khung không cao vô hạn', async ({ page }) => {
  await moIde(page, 'for i in range(300):\n    print(i)\nprint(chua_co)\n');
  await page.getByRole('button', { name: /Chạy/ }).tap();
  await expect(page.getByText('NameError ở dòng 3')).toBeInViewport({ ratio: 1, timeout: 40_000 });
  expect((await page.getByRole('region', { name: 'Kết quả' }).boundingBox())!.height).toBeLessThan(664);
});

test('/ide: chạm đúp nút Chạy không dừng chương trình', async ({ page }) => {
  await moIde(page, 'import time\ntime.sleep(1)\nprint("xong roi")\n');
  // Hai cú chạm vào cùng một chỗ, không đi tìm lại nút ở giữa: máy CI chậm thì lần tìm đó dài hơn cả một lần chạm đúp.
  const o = (await page.getByRole('button', { name: /Chạy/ }).boundingBox())!;
  for (let i = 0; i < 2; i++) await page.touchscreen.tap(o.x + o.width / 2, o.y + o.height / 2);
  await expect(page.getByRole('region', { name: 'Kết quả' })).toContainText('xong roi', { timeout: 40_000 });
});

test('/ide: mã của mình không mất khi mở từ bài học, khi tải lại, hay khi chạm nhầm một ví dụ', async ({ page }) => {
  await moIde(page, 'nhap_cu = 1\n');
  await page.goto('/?ghe'); // đổi hẳn trang để lần mở sau là một lần tải mới
  await page.goto(`/ide#code=${maHoa('tu_bai_hoc = 2\n')}`);
  await page.getByRole('button', { name: /cho chạy/ }).tap();
  await expect(page.getByRole('button', { name: 'Lấy lại mã trước đó' })).toBeVisible();

  await oMa(page).focus();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.type('sua_them = 3');
  await expect.poll(() => maDaLuu(page)).toContain('sua_them = 3');
  await page.reload();
  await oMa(page).waitFor({ state: 'attached' });
  await page.waitForTimeout(1_200); // quá nhịp tự lưu 800 ms: bản cũ ghi đè đúng lúc này
  expect(await maDaLuu(page)).toContain('sua_them = 3');

  // Đoạn đã tin rồi tự sửa thì tải lại không hỏi nữa. Xem liền HAI ví dụ: ví dụ thứ hai từng xoá chỗ cất, đúng lúc dải vừa
  // báo là mã vẫn còn. Cả bản sửa lẫn bản nháp có trước khi mở link phải còn.
  await expect(page.getByRole('button', { name: '▶ Chạy' })).toBeEnabled();
  for (const index of [1, 2]) await page.locator('select').selectOption({ index });
  await expect.poll(() => maDaLuu(page)).not.toContain('sua_them');
  const layLai = page.getByRole('button', { name: 'Lấy lại mã trước đó' });
  for (const ban of ['sua_them = 3', 'nhap_cu = 1', 'sua_them = 3']) {
    await layLai.tap();
    await expect.poll(() => maDaLuu(page)).toContain(ban);
  }
});

test('/ide mở từ link lạ: câu hỏi đi theo đoạn mã của link, không đường nào chạy được nó mà chưa trả lời', async ({ page }) => {
  await moIde(page, 'nhap_cu = 1\n');
  await page.goto('/?ghe');
  await page.goto(`/ide#code=${maHoa('print("ma cua link")\n')}`);
  const chay = page.getByRole('button', { name: '▶ Chạy' });
  const layLai = page.getByRole('button', { name: 'Lấy lại mã trước đó' });
  const hoi = page.getByRole('button', { name: /cho chạy/ });
  await expect(chay).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Xem từng bước' }), 'ghi vết cũng là chạy mã').toBeDisabled();

  // Ví dụ có sẵn thì chạy được ngay, còn lấy đoạn của link về là hỏi lại.
  await page.locator('select').selectOption({ index: 1 });
  await expect(chay).toBeEnabled();
  await expect(hoi).toBeHidden();
  await layLai.tap();
  await expect(oMa(page)).toHaveValue(/ma cua link/);
  await expect(chay).toBeDisabled();

  // Sửa một chữ thì vẫn là mã của link: mở lại /ide sau đó phải hỏi, và trả lời rồi thì lần sau thôi hỏi.
  await oMa(page).focus();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.type('# them');
  await expect.poll(() => maDaLuu(page)).toContain('# them');
  // Viết tiếp vào đoạn của link mà chưa trả lời, rồi chọn ví dụ: phần vừa viết từng mất hẳn, không còn ở đâu.
  await page.locator('select').selectOption({ index: 2 });
  await expect(oMa(page)).not.toHaveValue(/# them/);
  await layLai.tap();
  await expect(oMa(page)).toHaveValue(/# them/);
  await expect.poll(() => maDaLuu(page)).toContain('# them');
  for (const lan of ['chưa trả lời', 'đã trả lời']) {
    await page.goto('/?ghe');
    await page.goto('/ide');
    await expect(oMa(page)).toHaveValue(/# them/);
    if (lan === 'đã trả lời') await expect(chay).toBeEnabled();
    else {
      await expect(chay).toBeDisabled();
      await hoi.tap();
      await expect(page.getByRole('region', { name: 'Kết quả' })).toContainText('ma cua link', { timeout: 40_000 });
    }
  }
  await layLai.tap();
  await expect(oMa(page)).toHaveValue(/nhap_cu = 1/);
});

test('/ide trên máy tính, link lạ: chọn ví dụ rồi Ctrl+Z không đưa mã của link về ô đã hết hỏi', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false })).newPage();
  await giaApi(page);
  await page.goto(`/ide#code=${maHoa('print("ma cua link")\n')}`);
  const dong = page.locator('.monaco-editor .view-lines');
  await expect(dong).toContainText('ma cua link', { timeout: 40_000 });
  await page.locator('select').selectOption({ index: 1 });
  await expect(dong).not.toContainText('ma cua link');
  await expect(page.getByRole('button', { name: '▶ Chạy' })).toBeEnabled();
  await dong.click();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ControlOrMeta+z');
  await page.waitForTimeout(300);
  await expect(dong).not.toContainText('ma cua link');
  // Cú đầu của lần bấm đúp thay "Lấy lại" bằng nút "cho chạy" ngay dưới con trỏ: cú sau không được thành câu trả lời.
  await page.getByRole('button', { name: 'Lấy lại mã trước đó' }).dblclick();
  await expect(dong).toContainText('ma cua link');
  await expect(page.getByRole('button', { name: '▶ Chạy' })).toBeDisabled();
  // Chiều ngược lại: Ctrl+Z từng đưa ví dụ về dưới câu hỏi của link, trả lời xong thì Ctrl+Y đưa mã của link về chạy luôn.
  await dong.click();
  await page.keyboard.press('ControlOrMeta+z');
  await page.waitForTimeout(300);
  await expect(dong).toContainText('ma cua link');
  // Hai link khác nhau: tin link này không có nghĩa là Ctrl+Z được chạy luôn link kia.
  await page.locator('select').selectOption({ index: 1 });
  await page.goto('/?ghe');
  await page.goto(`/ide#code=${maHoa('print("link thu hai")\n')}`);
  await expect(dong).toContainText('link thu hai', { timeout: 40_000 });
  await page.getByRole('button', { name: 'Lấy lại mã trước đó' }).click();
  await expect(dong).toContainText('ma cua link');
  await dong.click();
  await page.keyboard.press('ControlOrMeta+z');
  await page.waitForTimeout(300);
  await expect(dong).not.toContainText('link thu hai');
  await page.context().close();
});

test('/ide, đang chờ máy chủ chạy ví dụ mà lấy mã của link về: không chạy nhầm sang mã đó, nút Dừng vẫn bấm được', async ({ page }) => {
  await giaApi(page);
  let tha = () => {};
  const cho = new Promise<void>((xong) => (tha = xong));
  await page.route(`${API}/api/python/run`, async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback();
    await cho;
    return route.fulfill({
      status: 503,
      contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Credentials': 'true' },
      body: JSON.stringify({ error: { status: 503, message: 'tắt', code: 'GRADER_OFFLINE' } }),
    });
  });
  // Tài khoản thật thì /ide hỏi máy chủ trước, hỏng mới chạy trong trình duyệt.
  const than = Buffer.from(JSON.stringify({ email: 'nguoi@dung.vn', exp: 4_102_444_800 })).toString('base64url');
  await page.addInitScript((t) => localStorage.setItem('pe_access', t), `x.${than}.x`);
  await page.goto(`/ide#code=${maHoa('print("ma cua link")\n')}`);
  await page.locator('select').selectOption({ index: 1 });
  await page.getByRole('button', { name: '▶ Chạy' }).tap();
  await expect(page.getByRole('button', { name: '■ Dừng' })).toBeVisible();
  await page.waitForTimeout(600); // quá khoảng chống chạm đúp
  await page.getByRole('button', { name: 'Lấy lại mã trước đó' }).tap();
  await expect(oMa(page)).toHaveValue(/ma cua link/);
  await expect(page.getByRole('button', { name: '■ Dừng' })).toBeEnabled();
  tha();
  const ketQua = page.getByRole('region', { name: 'Kết quả' });
  await expect(ketQua).toContainText('Tổng tiền: 75000', { timeout: 60_000 });
  await expect(ketQua).not.toContainText('ma cua link');
  await expect(page.getByRole('button', { name: '▶ Chạy' })).toBeDisabled();
});

test('/ide mở hai thẻ: thẻ cũ chọn ví dụ không xoá đoạn mã thẻ kia vừa cất', async ({ page }) => {
  await moIde(page, 'print("the cu")\n');
  const the2 = await page.context().newPage();
  await giaApi(the2);
  await the2.goto('/ide');
  await oMa(the2).fill('bai_o_the_hai = 1\n');
  await the2.locator('select').selectOption({ index: 1 });
  await expect(the2.getByRole('button', { name: 'Lấy lại mã trước đó' })).toBeVisible();
  await the2.close();
  await page.locator('select').selectOption({ index: 2 });
  await expect.poll(() => page.evaluate(() => localStorage.getItem('pe_ide_code_cu'))).toContain('bai_o_the_hai');
});

for (const [rong, height, cao] of [[[320], 568, 180], [[360, 384, 390], 640, 130], [[640], 360, 90]] as const) {
  test(`thanh trên của /ide ở ${rong.join(', ')}px: mục nào cũng thấy trọn, thanh không ăn hết màn`, async ({ page }) => {
    await moIde(page, 'x = 1\n');
    for (const width of rong) {
      await page.setViewportSize({ width, height });
      for (const muc of await page.getByRole('navigation', { name: 'Khu vực chính' }).getByRole('link').all())
        await expect(muc).toBeInViewport({ ratio: 1 });
      expect((await page.getByRole('banner').boundingBox())!.height, `${width}px`).toBeLessThanOrEqual(cao);
    }
  });
}

test('mini project: chấm xong thấy kết quả, "Chặng sau" đưa đề mới vào màn, không mời bấm Ctrl + Enter', async ({ page }) => {
  await page.goto('/du-an/bao-cao-doanh-thu');
  await page.getByRole('button', { name: /^Chạy và chấm chặng 1/ }).tap();
  const kq = page.getByRole('region', { name: 'Kết quả chấm' });
  await expect(kq).toBeVisible({ timeout: 40_000 });
  await expect(kq.locator('p').first()).toBeInViewport({ ratio: 1 });
  await expect(page.getByText('Ctrl + Enter')).toBeHidden();

  await page.getByRole('button', { name: 'Chặng sau →' }).tap();
  await expect(page.getByRole('region', { name: 'Chặng 2' }).getByRole('heading')).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('region', { name: 'Chặng 2' }).getByRole('heading')).toBeFocused();
});

/** Tương phản WCAG của một màu chữ trên nền có alpha, khi phía sau nền đó là giấy sáng (trường hợp xấu nhất). */
function tuongPhanTrenGiay(chu: string, nen: string) {
  const so = (m: string) => (m.match(/[\d.]+/g) || []).map(Number);
  const [r, g, b, a = 1] = so(nen);
  const giay = [250, 240, 220];
  const sang = (c: number[]) => {
    const [x, y, z] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * x + 0.7152 * y + 0.0722 * z;
  };
  const [l1, l2] = [sang(so(chu).slice(0, 3)), sang([r, g, b].map((v, i) => v * a + giay[i] * (1 - a)))];
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

test('trang nền giấy: chữ trên thanh điều hướng vẫn đọc được khi cuộn qua tờ giấy sáng', async ({ page }) => {
  for (const duong of ['/lo-trinh', '/lo-trinh/backend', '/du-an/bao-cao-doanh-thu']) {
    await page.goto(duong);
    const dai = page.getByRole('navigation', { name: 'Các khu trong phòng' });
    const [chu, nen] = await dai.evaluate((el) => [
      getComputedStyle(el.querySelector('a:not([aria-current])')!).color,
      getComputedStyle(el).backgroundColor,
    ]);
    expect(tuongPhanTrenGiay(chu, nen), duong).toBeGreaterThanOrEqual(4.5);
  }
});
