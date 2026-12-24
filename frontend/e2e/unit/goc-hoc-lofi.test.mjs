import test from 'node:test';
import assert from 'node:assert/strict';

import { taoLofi } from '../../src/components/goc-hoc/lofi.js';

function mayGia() {
  const dem = { dao: [], nguon: [], ngat: 0, suspend: 0, resume: 0 };
  const thamSo = () => ({
    value: 0,
    setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {},
    exponentialRampToValueAtTime(v) { if (!(v > 0)) throw new RangeError('dốc hàm mũ cần số dương'); },
  });
  const nut = (them = {}) => ({ connect() {}, disconnect() { dem.ngat++; }, gain: thamSo(), frequency: thamSo(), Q: thamSo(),
    detune: thamSo(), threshold: thamSo(), ratio: thamSo(), delayTime: thamSo(), ...them });
  const choi = (so) => () => { const n = nut({ start(t) { so.push(t); }, stop() {} }); return n; };
  const may = {
    currentTime: 0, sampleRate: 800, destination: {},
    createGain: () => nut(), createBiquadFilter: () => nut(), createDynamicsCompressor: () => nut(), createDelay: () => nut(),
    createOscillator: choi(dem.dao), createBufferSource: choi(dem.nguon),
    createBuffer: (kenh, dai) => ({ getChannelData: () => new Float32Array(dai) }),
    resume() { dem.resume++; }, suspend() { dem.suspend++; },
  };
  return { may, dem };
}

test('chưa bấm thì không tạo máy âm thanh nào — trình duyệt cấm tự phát', () => {
  let tao = 0;
  const l = taoLofi(() => { tao++; return mayGia().may; });
  assert.equal(tao, 0);
  assert.equal(l.playing, false);
  l.stop();
  assert.equal(tao, 0, 'tắt khi chưa bật cũng không được tạo máy');
});

test('bấm phát thì xếp nốt trước hơn một giây, không nốt nào ở quá khứ', (t) => {
  const { may, dem } = mayGia();
  may.currentTime = 12;
  const l = taoLofi(() => may);
  t.after(() => l.stop());
  assert.equal(l.start(), true);
  assert.equal(l.playing, true);
  assert.ok(dem.dao.length > 10 && dem.nguon.length > 8, `chỉ có ${dem.dao.length} dao động, ${dem.nguon.length} tiếng ồn`);
  const luc = [...dem.dao.slice(1), ...dem.nguon];
  assert.ok(luc.every((x) => x >= 12), 'có nốt xếp trước giờ hiện tại');
  assert.ok(Math.max(...luc) > 13, 'không xếp trước đủ xa: tab chạy nền sẽ đứt nhạc');
});

test('tắt thì ngắt kênh đang phát và cho máy nghỉ; bật lại dùng đúng máy cũ', async (t) => {
  const { may, dem } = mayGia();
  let tao = 0;
  const l = taoLofi(() => { tao++; return may; });
  t.after(() => l.stop());
  l.start();
  l.stop();
  assert.equal(l.playing, false);
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(dem.ngat, 1);
  assert.equal(dem.suspend, 1);
  l.start();
  assert.equal(tao, 1);
  assert.equal(l.playing, true);
});

test('máy không phát được thì `start` trả false và không giả vờ đang phát', () => {
  const l = taoLofi(() => { throw new Error('không có Web Audio'); });
  assert.equal(l.start(), false);
  assert.equal(l.playing, false);
});
