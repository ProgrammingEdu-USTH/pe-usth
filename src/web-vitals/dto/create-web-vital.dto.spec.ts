import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BadRequestException } from '@nestjs/common';
import { DUONG_DAN_CO_DINH, parseVital, route } from './create-web-vital.dto';

const mau = {
  metric: 'LCP',
  value: 234.5,
  pagePath: '/lesson/python_advanced',
  deviceType: 'mobile',
  networkType: '4g',
};

describe('route', () => {
  it('bỏ query và fragment TRƯỚC khi so khớp', () => {
    expect(route('/lesson/python_advanced?lesson=private#riêng')).toBe(
      '/lesson/:courseId',
    );
  });

  it('gộp đoạn ĐỘNG về một khoá cố định, không giữ id thật', () => {
    expect(route('/bookshelf/mon-hoc-cua-toi')).toBe('/bookshelf/:courseSlug');
    expect(route('/card/the-rieng-cua-toi')).toBe('/card/:cardId');
    expect(route('/du-an/42')).toBe('/du-an/:id');
  });

  it('trang cố định khớp y nguyên', () => {
    for (const p of DUONG_DAN_CO_DINH) expect(route(p)).toBe(p);
  });

  it('trang lạ -> undefined, KHÔNG đoán hay giữ nguyên', () => {
    expect(route('/khong-co-trang-nay')).toBeUndefined();
    expect(route('https://evil.example/phish')).toBeUndefined();
    // Chứa `/` nên không khớp mẫu một-đoạn của `/card/:cardId`.
    expect(route('/card/a/b')).toBeUndefined();
  });
});

describe('parseVital', () => {
  it('nhận body hợp lệ, chuẩn hoá pagePath', () => {
    const got = parseVital(mau);
    expect(got.pagePath).toBe('/lesson/:courseId');
    expect(got).toMatchObject({
      metric: 'LCP',
      value: 234.5,
      deviceType: 'mobile',
      networkType: '4g',
    });
  });

  it.each([
    { metric: 'khac' },
    { value: -1 },
    { value: '123' }, // `.strict()` tắt ép kiểu ngầm chuỗi -> số
    { pagePath: 'khong-bat-dau-bang-slash' },
    { pagePath: '/khong-co-trong-danh-sach' },
    { deviceType: 'tablet' },
    { networkType: '5g' },
    { userId: 7 }, // trường thừa — kể cả khi tên trường "hợp lý"
    { ip: '1.2.3.4' },
  ])('400 cho body sai hình dạng: %j', (doi) => {
    expect(() => parseVital({ ...mau, ...doi })).toThrow(BadRequestException);
  });

  it('thiếu trường bắt buộc -> 400', () => {
    const thieu: Record<string, unknown> = { ...mau };
    delete thieu.metric;
    expect(() => parseVital(thieu)).toThrow(BadRequestException);
  });

  it('thông điệp lỗi CỐ ĐỊNH, không lặp lại giá trị đã gửi', () => {
    try {
      parseVital({ ...mau, pagePath: 'https://private.example/bi-mat' });
      throw new Error('phải ném BadRequestException');
    } catch (e) {
      expect(e).toBeInstanceOf(BadRequestException);
      const msg = JSON.stringify((e as BadRequestException).getResponse());
      expect(msg).not.toMatch(/private|bi-mat/);
    }
  });
});

describe('danh sách trang khớp CHECK ở migration', () => {
  it('GHIM: DUONG_DAN_CO_DINH và CHECK `page_path` trong migration PHẢI khớp nhau', () => {
    // Hai danh sách lệch nhau thì DB từ chối một giá trị mà DTO đã cho qua
    // (hoặc ngược lại, DB cho qua một giá trị DTO lẽ ra phải chặn) — cả hai
    // đều là một lỗ, không phải chuyện thẩm mỹ. Đọc thẳng file migration thay
    // vì chép tay danh sách thứ ba vào đây, để không có nguồn thứ ba để lệch.
    const sql = readFileSync(
      join(
        __dirname,
        '../../../prisma/migrations/20261217000000_web_vitals/migration.sql',
      ),
      'utf8',
    );
    const motDongDong = [
      '/lesson/:courseId',
      '/bookshelf/:courseSlug',
      '/card/:cardId',
      '/du-an/:id',
    ];
    for (const p of [...DUONG_DAN_CO_DINH, ...motDongDong]) {
      expect(sql).toContain(`'${p}'`);
    }
  });
});
