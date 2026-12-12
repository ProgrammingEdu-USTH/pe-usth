/**
 * MÓC GIAO DIỆN CHO TRANG TĨNH (TV-33a): `/pe-config.js` phát hai hằng, `static/js/giao-dien-tinh.js` đặt
 * `data-giao-dien` trên <html> của trang tĩnh.
 *
 * VÌ SAO CÓ: trang tĩnh không chạy script trước-paint của React, nên đây là bản thứ hai của cùng một luật. Ca dưới
 * CHẠY cả chuỗi (tuyến cấu hình → script) và so với script của React, để hai bản không lệch nhau trong im lặng.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

import {
  COOKIE_XEM_TRUOC,
  GIAO_DIEN,
  GIAO_DIEN_KHI_CHUA_CHON,
  KHOA_GIAO_DIEN,
  THIEN_VAN_DOT_2,
  THUOC_TINH_DOT,
  taoScriptTruocPaint,
} from '../../src/lib/giao-dien.ts';

const doc = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8').replace(/\r/g, '');
const TINH = doc('public/static/js/giao-dien-tinh.js');

/** Chạy tuyến `/pe-config.js` THẬT (bỏ dòng import và chữ `export`), trả về đoạn script nó phát. */
function phatCauHinh(hang) {
  const ma = doc('src/app/pe-config.js/route.ts')
    .replace(/^import \{[^}]*\} from '@\/lib\/giao-dien';$/m, '')
    .replace(/^export /gm, '');
  let than = null;
  const Response = class {
    constructor(b) {
      than = b;
    }
  };
  vm.runInNewContext(`${ma}\nGET();`, { ...hang, Response, process: { env: {} } });
  return than;
}

/** Một trang tĩnh giả: chạy cấu hình rồi chạy móc, trả `data-giao-dien` (hoặc null). */
function trangTinh({ luu, cookie, dot2 = THIEN_VAN_DOT_2, chuaChon = GIAO_DIEN_KHI_CHUA_CHON, khoBiChan = false }) {
  const dataset = {};
  const boi = {
    window: {},
    document: { cookie, documentElement: { dataset } },
    localStorage: {
      getItem: (k) => {
        if (khoBiChan) throw new Error('chặn');
        return k === KHOA_GIAO_DIEN ? luu : null;
      },
    },
  };
  vm.createContext(boi);
  vm.runInContext(phatCauHinh({ THIEN_VAN_DOT_2: dot2, GIAO_DIEN_KHI_CHUA_CHON: chuaChon }), boi);
  vm.runInContext(TINH, boi);
  return dataset.giaoDien ?? null;
}

/** Cùng đầu vào, script trước-paint của React có bật cổng đợt 2 không. */
function react({ luu, cookie, dot2 }) {
  const thuocTinh = {};
  // Script của React GHI cookie (đồng bộ lựa chọn): trình duyệt thật cộng thêm chứ không thay cả chuỗi.
  let hu = cookie;
  const boi = {
    document: {
      get cookie() {
        return hu;
      },
      set cookie(v) {
        hu = hu ? `${hu}; ${v.split(';')[0]}` : v.split(';')[0];
      },
      body: { classList: { toggle() {} } },
      documentElement: { setAttribute: (k, v) => (thuocTinh[k] = v) },
    },
    localStorage: { getItem: (k) => (k === KHOA_GIAO_DIEN ? luu : null) },
    location: { search: '', pathname: '/ide', hash: '' },
    URLSearchParams,
  };
  vm.runInNewContext(taoScriptTruocPaint(dot2), boi);
  return thuocTinh[THUOC_TINH_DOT] === '2';
}

const COOKIE = ['', `${COOKIE_XEM_TRUOC}=1`, `a=b; ${COOKIE_XEM_TRUOC}=1; c=d`, `x${COOKIE_XEM_TRUOC}=1`, `${COOKIE_XEM_TRUOC}=10`];
const LUU = [null, ...GIAO_DIEN, 'rác'];

test('trang tĩnh bật đúng lúc trang React bật đợt 2: mọi lựa chọn đã lưu × cookie × hằng số', () => {
  let bat = 0;
  for (const luu of LUU) {
    for (const cookie of COOKIE) {
      for (const dot2 of [false, true]) {
        const ra = trangTinh({ luu, cookie, dot2 });
        assert.equal(ra, react({ luu, cookie, dot2 }) ? 'thien-van' : null, `luu=${luu} cookie="${cookie}" dot2=${dot2}`);
        if (ra) bat += 1;
      }
    }
  }
  assert.ok(bat > 0, 'không tổ hợp nào bật: bộ giả đã hỏng');
});

test('bốn tổ hợp người học: chỉ "đã chọn đài + xem trước" mới mang data-giao-dien khi đợt 2 còn tắt', () => {
  const mot = (luu, cookie) => trangTinh({ luu, cookie, dot2: false });
  assert.equal(mot('lofi', ''), null);
  assert.equal(mot('lofi', `${COOKIE_XEM_TRUOC}=1`), null);
  assert.equal(mot('thien-van', ''), null);
  assert.equal(mot('thien-van', `${COOKIE_XEM_TRUOC}=1`), 'thien-van');
});

test('người chưa chọn theo hằng GIAO_DIEN_KHI_CHUA_CHON của máy chủ; kho bị chặn thì giữ lofi', () => {
  assert.equal(trangTinh({ luu: null, cookie: '', dot2: true, chuaChon: 'thien-van' }), 'thien-van');
  assert.equal(trangTinh({ luu: null, cookie: '', dot2: true, chuaChon: 'lofi' }), null);
  assert.equal(trangTinh({ luu: 'lofi', cookie: '', dot2: true, chuaChon: 'thien-van' }), null);
  assert.equal(trangTinh({ luu: 'thien-van', cookie: '', dot2: true, khoBiChan: true }), null);
});

test('/pe-config.js phát đúng hai hằng của lib/giao-dien, không ghi cứng', () => {
  const route = doc('src/app/pe-config.js/route.ts');
  assert.match(route, /^import \{ GIAO_DIEN_KHI_CHUA_CHON, THIEN_VAN_DOT_2 \} from '@\/lib\/giao-dien';$/m);
  assert.match(route, /dot2: THIEN_VAN_DOT_2, chuaChon: GIAO_DIEN_KHI_CHUA_CHON/);
  const phat = phatCauHinh({ THIEN_VAN_DOT_2, GIAO_DIEN_KHI_CHUA_CHON });
  assert.ok(phat.includes(`window.__PE_TV=${JSON.stringify({ dot2: THIEN_VAN_DOT_2, chuaChon: GIAO_DIEN_KHI_CHUA_CHON })};`));
  assert.ok(phat.startsWith('window.__PE_API_ORIGIN='), 'dòng địa chỉ API cũ phải còn nguyên');
});

test('móc ngắn, không đụng data-theme, và Máy tính nạp nó đồng bộ trước CSS', () => {
  assert.ok(TINH.trim().split('\n').length <= 30, 'giao-dien-tinh.js dài quá 30 dòng');
  const ma = TINH.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/data-theme|dataset\.theme|setAttribute/.test(ma), 'data-theme là trục sáng/tối của Quán Mây');
  const html = doc('public/goc-hoc/may-tinh/index.html');
  const dau = html.slice(0, html.indexOf('</head>'));
  const cauHinh = dau.indexOf('<script src="/pe-config.js"></script>');
  const moc = dau.indexOf('<script src="/static/js/giao-dien-tinh.js"></script>');
  const css = dau.indexOf('rel="stylesheet"');
  assert.ok(cauHinh >= 0 && moc > cauHinh && css > moc, `thứ tự trong <head>: pe-config ${cauHinh}, móc ${moc}, css ${css}`);
});
