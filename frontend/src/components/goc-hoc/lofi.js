/*
 * Nhạc lofi của Góc học, TỰ SINH bằng Web Audio: hoà âm, trầm, trống, tiếng đĩa
 * than và vài nốt giai điệu ngẫu nhiên.
 *
 * Vì sao không dùng tệp nhạc: không phải tải gì, không vướng bản quyền, và vòng
 * nhạc không lặp y hệt. Muốn thay bằng bản thu thật thì giữ nguyên ba thứ bên
 * ngoài: `start()` (trả `false` nếu máy không phát được), `stop()`, `playing`.
 *
 * Trình duyệt chỉ cho phát tiếng sau một cú bấm, nên không gì được tạo ra trước
 * lần `start()` đầu tiên và `start()` phải được gọi ngay trong cú bấm ấy.
 */
const BPM = 74;
const PHACH = 60 / BPM; /* một phách, giây */
const O_NHIP = PHACH * 4;
const XEP_TRUOC = 1.6; /* xếp lịch trước chừng này giây: tab nền bị bóp hẹn giờ còn 1 lần/giây */

/* ii – V – I – vi ở Đô trưởng, nốt MIDI: trầm rồi bốn nốt hoà âm. */
const VONG = [
  { tram: 38, hop: [53, 57, 60, 64] }, /* Dm9  */
  { tram: 43, hop: [53, 57, 59, 64] }, /* G13  */
  { tram: 36, hop: [52, 55, 59, 62] }, /* Cmaj9 */
  { tram: 45, hop: [55, 59, 60, 64] }, /* Am9  */
];
const NGU_CUNG = [72, 74, 76, 79, 81];
const tanSo = (midi) => 440 * 2 ** ((midi - 69) / 12);

export function taoLofi(taoMay = () => new (window.AudioContext || window.webkitAudioContext)()) {
  let may = null, nen = null, rung = null, on = null;
  let kenh = null; /* mỗi lần phát một kênh riêng: tắt rồi bật không nghe lại nốt đã xếp */
  let hen = 0, oNhip = 0, luc = 0, dangPhat = false;

  /** Nối một chuỗi nút rồi trả nút đầu. */
  const noi = (...nut) => { for (let i = 0; i < nut.length - 1; i++) nut[i].connect(nut[i + 1]); return nut[0]; };
  const am = (gia) => { const g = may.createGain(); g.gain.value = gia; return g; };
  const loc = (kieu, tan, q) => { const f = may.createBiquadFilter(); f.type = kieu; f.frequency.value = tan; if (q) f.Q.value = q; return f; };

  function dung() {
    nen = may.createDynamicsCompressor();
    nen.threshold.value = -18; nen.ratio.value = 3;
    noi(loc('lowpass', 5200), nen);
    nen.connect(may.destination);
    /* một bộ dao động chậm làm hoà âm "chao" như băng cát-sét */
    const lfo = may.createOscillator(); lfo.frequency.value = 0.7;
    rung = am(6); noi(lfo, rung); lfo.start();
    on = may.createBuffer(1, may.sampleRate * 4, may.sampleRate);
    const d = on.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  /** Âm lượng lên nhanh rồi tắt dần; `giu` là phần còn ngân ở ba phần tư nốt.
      Dốc hàm mũ của Web Audio không nhận số 0. */
  function bao(luc0, dinh, len, dai, giu = 0) {
    const g = am(0);
    g.gain.setValueAtTime(0.0001, luc0);
    g.gain.linearRampToValueAtTime(dinh, luc0 + len);
    if (giu) g.gain.exponentialRampToValueAtTime(dinh * giu, luc0 + dai * 0.75);
    g.gain.exponentialRampToValueAtTime(0.0001, luc0 + dai);
    return g;
  }
  function dao(kieu, tan, luc0, dai, ra, lech = 0) {
    const o = may.createOscillator(); o.type = kieu; o.frequency.setValueAtTime(tan, luc0); o.detune.value = lech;
    o.connect(ra); o.start(luc0); o.stop(luc0 + dai + 0.05); return o;
  }
  /** Bộ lọc đứng trước `ra`. */
  function truoc(ra, kieu, tan, q) { const f = loc(kieu, tan, q); f.connect(ra); return f; }
  function tiengOn(luc0, dai, ra) {
    const s = may.createBufferSource(); s.buffer = on; s.loop = true; s.connect(ra);
    s.start(luc0, Math.random() * 3); s.stop(luc0 + dai);
  }

  function hopAm(notes, luc0, dai, manh) {
    const ra = loc('lowpass', 1500); ra.connect(kenh.vao);
    notes.forEach((n, i) => {
      const t = luc0 + i * 0.018; /* rải nhẹ như tay đánh đàn */
      const g = bao(t, manh, 0.025, dai, 0.32); g.connect(ra);
      rung.connect(dao('sine', tanSo(n), t, dai, g).detune);
      rung.connect(dao('triangle', tanSo(n), t, dai, g, 5).detune);
    });
  }
  function tram(n, luc0, dai) { const g = bao(luc0, 0.19, 0.02, dai, 0.4); g.connect(kenh.vao); dao('sine', tanSo(n), luc0, dai, g); }
  function trongCai(luc0) {
    const g = bao(luc0, 0.42, 0.004, 0.32); g.connect(kenh.vao);
    dao('sine', 118, luc0, 0.32, g).frequency.exponentialRampToValueAtTime(46, luc0 + 0.13);
  }
  function trongCon(luc0) {
    const g = bao(luc0, 0.13, 0.003, 0.19); g.connect(kenh.vao);
    tiengOn(luc0, 0.2, truoc(g, 'bandpass', 1700, 0.8));
    const th = bao(luc0, 0.06, 0.002, 0.09); th.connect(kenh.vao); dao('triangle', 182, luc0, 0.09, th);
  }
  function mu(luc0, manh) { const g = bao(luc0, manh, 0.002, 0.055); g.connect(kenh.vao); tiengOn(luc0, 0.06, truoc(g, 'highpass', 7600)); }
  function giaiDieu(luc0) {
    let o = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < 4; i++) {
      const t = luc0 + (o * PHACH) / 2;
      if (t >= luc0 + O_NHIP) break;
      const g = bao(t, 0.045, 0.03, 0.9); g.connect(kenh.vao); g.connect(kenh.vang);
      dao('sine', tanSo(NGU_CUNG[Math.floor(Math.random() * NGU_CUNG.length)]), t, 0.9, g);
      o += 1 + Math.floor(Math.random() * 2);
    }
  }

  function xepONhip(so, t) {
    const v = VONG[so % VONG.length];
    const tre = PHACH * 0.09; /* nhịp lơi: nốt lệch chậm một chút */
    hopAm(v.hop, t, O_NHIP * 0.95, 0.045);
    hopAm(v.hop.slice(1), t + PHACH * 2.5 + tre, PHACH * 1.2, 0.022);
    tram(v.tram, t, PHACH * 1.5);
    tram(v.tram, t + PHACH * 2.5 + tre, PHACH * 1.2);
    trongCai(t); trongCai(t + PHACH * 2.5 + tre);
    if (so % 2 === 1) trongCai(t + PHACH * 1.75);
    trongCon(t + PHACH + 0.012); trongCon(t + PHACH * 3 + 0.012);
    for (let i = 0; i < 8; i++) mu(t + (i * PHACH) / 2 + (i % 2 ? tre : 0), (i % 2 ? 0.022 : 0.038) * (0.7 + Math.random() * 0.6));
    if (so % 4 === 2 || so % 8 === 7) giaiDieu(t);
  }
  /** Tiếng lạo xạo của đĩa than cho một ô nhịp. */
  function laoXao(t) {
    const nenTieng = am(0.0035); nenTieng.connect(kenh.vao);
    tiengOn(t, O_NHIP, truoc(nenTieng, 'highpass', 2500));
    for (let i = 0; i < 9; i++) {
      const tk = t + Math.random() * O_NHIP;
      const g = bao(tk, 0.02 + Math.random() * 0.05, 0.001, 0.012); g.connect(kenh.vao); tiengOn(tk, 0.015, truoc(g, 'bandpass', 3200, 1.4));
    }
  }

  function moKenh() {
    const vao = am(0);
    vao.gain.setValueAtTime(0.0001, may.currentTime);
    vao.gain.linearRampToValueAtTime(1, may.currentTime + 0.5);
    vao.connect(nen);
    const vang = am(0.5), tre = may.createDelay(2), hoi = am(0.3);
    tre.delayTime.value = PHACH * 0.75;
    noi(vang, tre, vao); noi(tre, hoi, tre);
    return { vao, vang };
  }

  function xepLich() {
    while (luc < may.currentTime + XEP_TRUOC) {
      xepONhip(oNhip, luc); laoXao(luc);
      oNhip++; luc += O_NHIP;
    }
  }

  return {
    get playing() { return dangPhat; },
    start() {
      if (dangPhat) return true;
      try {
        if (!may) { may = taoMay(); dung(); }
        if (may.resume) may.resume();
        kenh = moKenh();
        dangPhat = true;
        luc = may.currentTime + 0.08;
        xepLich();
        hen = setInterval(xepLich, 250);
        return true;
      } catch {
        dangPhat = false; may = null;
        return false;
      }
    },
    stop() {
      if (!dangPhat) return;
      dangPhat = false;
      clearInterval(hen);
      const cu = kenh; kenh = null;
      cu.vao.gain.cancelScheduledValues(may.currentTime);
      cu.vao.gain.setValueAtTime(cu.vao.gain.value, may.currentTime);
      cu.vao.gain.linearRampToValueAtTime(0, may.currentTime + 0.25);
      setTimeout(() => { cu.vao.disconnect(); if (!dangPhat && may && may.suspend) may.suspend(); }, 300);
    },
  };
}

/** Một bản dùng chung: cảnh được dựng lại khi số liệu về muộn thì nhạc vẫn phát tiếp. */
export const lofi = taoLofi();
