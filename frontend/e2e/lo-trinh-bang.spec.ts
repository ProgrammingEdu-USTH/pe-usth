// BẢNG GHIM /lo-trinh: thứ chỉ trình duyệt mới biết. Hình vẽ bằng toạ độ tính tay nên khung bao khai trong `khoi.ts` có thể
// lệch khỏi hình thật, và nhãn của hai phần có thể đè nhau ở một mục tiêu mà không ai mở ra xem.
//   cd frontend && npx playwright test -c e2e/playwright.config.ts lo-trinh-bang
import { expect, test, type Page } from '@playwright/test';

import { MUC_TIEU, type MaMuc } from '../src/lib/lo-trinh/cua-ban';
import { KHOI, O_BAO } from '../src/lib/lo-trinh/khoi';

const API = process.env.E2E_API_URL || 'http://localhost:5000';
const mo = async (page: Page, muc: MaMuc = 'quan') => {
  await page.route(`${API}/**`, (r) => r.abort());
  await page.addInitScript((m) => { if (!localStorage.getItem('pe-lo-trinh:cua-ban')) localStorage.setItem('pe-lo-trinh:cua-ban', JSON.stringify({ muc: m })); }, muc);
  await page.goto('/lo-trinh');
  await expect(page.locator('#lt-goi-y')).toBeVisible();
};
/** Các cặp chữ đè nhau quá 1px trong bản vẽ đang hiện. */
const chuDe = (page: Page) => page.evaluate(() => {
  const chu = [...document.querySelectorAll<SVGTextElement>('svg[aria-label^="Bản vẽ"] text')].filter((t) => t.checkVisibility()).map((t) => ({ t: t.textContent, r: t.getBoundingClientRect() }));
  return chu.flatMap((a, i) => chu.slice(i + 1).filter((b) => Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 1 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > a.r.height * 0.3).map((b) => `${a.t} | ${b.t}`));
});

test.describe('máy tính', () => {
  test.use({ viewport: { width: 1536, height: 674 } });

  test('khung bao khai trong mã khớp hình thật của cả 18 phần', async ({ page }) => {
    await mo(page);
    const do_ = await page.evaluate((khoi) => Object.fromEntries(Object.entries(khoi).map(([ma, k]) => {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      for (const d of [...k.mat.map(([x]) => x), ...k.net]) g.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path')).setAttribute('d', d);
      svg.appendChild(g);
      document.body.appendChild(svg);
      const b = g.getBBox();
      svg.remove();
      return [ma, [b.x, b.y, b.width, b.height]];
    })), KHOI);
    for (const [ma, khai] of Object.entries(O_BAO)) khai.forEach((v, i) => expect(Math.abs(v - do_[ma][i]), `${ma}[${i}] khai ${v}, đo ${do_[ma][i]}`).toBeLessThanOrEqual(2));
  });

  test('bốn mục tiêu: chữ trên bản vẽ không đè nhau, đúng một nút “học tiếp”', async ({ page }) => {
    await mo(page);
    for (const muc of Object.keys(MUC_TIEU)) {
      await page.getByLabel('Thứ bạn muốn dựng').selectOption(muc);
      expect(await chuDe(page), muc).toEqual([]);
      await expect(page.getByRole('button', { name: /, học tiếp$/ })).toHaveCount(1);
    }
  });

  test('chỉ dùng bàn phím: mở một phần thì chi tiết hiện ở cột trái, bản vẽ vẫn dùng được, Esc trả lại chỗ cũ', async ({ page }) => {
    await mo(page);
    const phan = page.locator('[data-vat="api"]:visible');
    await phan.focus();
    await page.keyboard.press('Enter');
    const ngan = page.getByRole('region', { name: 'Đặt một người đứng giữa' });
    await expect(ngan).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('#lt-goi-y')).toHaveCount(0);
    // Không có màn mờ che: bấm thẳng phần khác trên bản vẽ là đổi nội dung.
    await page.locator('[data-vat="hoi"]:visible').click();
    await expect(page.getByRole('region', { name: 'Hỏi dữ liệu cho đúng' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#lt-goi-y')).toBeVisible();
    await expect(phan).toBeFocused();
  });

  test('gửi thử một yêu cầu đi hết các chặng; thử cho hỏng rồi thêm phần cứu thì hệ thống chịu được', async ({ page }) => {
    await mo(page);
    await page.getByRole('button', { name: 'Gửi thử một yêu cầu' }).click();
    const tiep = page.getByRole('button', { name: 'Đi tiếp' });
    const kq = page.getByText(/^Chặng 1\/\d/);
    await expect(kq).toBeVisible();
    const tong = Number(/\/(\d+)/.exec((await kq.textContent())!)![1]);
    for (let i = 1; i < tong; i++) await tiep.click();
    await expect(page.getByText(new RegExp(`^Chặng ${tong}/${tong}`))).toBeVisible();
    await expect(tiep).toHaveCount(0);
    await page.getByRole('button', { name: 'Xong', exact: true }).click();
    await page.getByRole('button', { name: 'Máy chủ hỏng' }).click();
    await expect(page.getByText('Máy chủ hỏng: gãy.')).toBeVisible();
    await page.getByRole('button', { name: 'Thêm “Ngã rẽ”' }).click();
    await expect(page.getByText('Máy chủ hỏng: gãy.')).toHaveCount(0);
    await expect(page.getByText('Máy chủ hỏng: chịu được.')).toBeVisible();
    await expect(page.locator('[data-the="nhieumay"]')).toHaveCount(1);
  });
});

test.describe('điện thoại', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });

  test('bản vẽ đứng: không tràn ngang, chữ không đè nhau, chi tiết mở thành hộp thoại', async ({ page }) => {
    await mo(page);
    for (const muc of Object.keys(MUC_TIEU)) {
      await page.getByLabel('Thứ bạn muốn dựng').selectOption(muc);
      expect(await chuDe(page), muc).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), muc).toBeLessThanOrEqual(0);
    }
    await page.locator('[data-vat="api"]:visible').tap();
    await expect(page.getByRole('dialog', { name: 'Đặt một người đứng giữa' })).toBeVisible();
  });
});
