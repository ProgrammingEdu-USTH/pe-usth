import { BANG, type Bo, type Diem, type Khung, type Vat } from './khung.ts';
import { gapTay } from './tranh.ts';

export type Song = { giay: number; buoc: number; noi: '' | 'Linh' | 'Nhanh' };

type O = SVGElement;
const kep = (t: number, a = 0, b = 1) => Math.max(a, Math.min(b, t));
const gon = (chu: string, dai: number) => (chu.length > dai ? `${chu.slice(0, dai - 1)}…` : chu);
const hien = (el: O, co: boolean) => {
  const v = co ? 'visible' : 'hidden';
  if (el.style.visibility !== v) el.style.visibility = v;
};

export function dungVe(svg: SVGSVGElement, bo: Bo): (k: Khung, song: Song) => void {
  const B = BANG[bo];
  const mot = (s: string) => svg.querySelector<O>(s)!;
  const nhieu = (s: string, goc: ParentNode = svg) => [...goc.querySelectorAll<O>(s)];
  const vat = nhieu('[data-vat]').map((el) => ({
    el,
    id: el.dataset.vat!,
    ti: el.dataset.vat!.startsWith('coc') ? B.coc : 1,
    than: el.querySelector<O>('[data-than]')!,
    bong: el.querySelector<O>('[data-bong]'),
    giay: el.querySelector<O>('[data-giay]'),
    chu: el.querySelector<O>('text')!,
  }));
  const khoi = nhieu('[data-khoi]');
  const den = nhieu('[data-den]');
  const hat = nhieu('[data-hat]');
  const mat = nhieu('[data-mat]');
  const con = nhieu('[data-con]');
  const may = nhieu('[data-may-mat]');
  const tua = nhieu('[data-tua-toc]');
  const canh = nhieu('[data-canh-tay]').map((el) => ({
    el,
    da: nhieu('[data-net="da"]', el),
    ao: nhieu('[data-net="ao"]', el),
    gap: el.querySelector<O>('[data-net="gap"]')!,
    khop: el.querySelector<O>('[data-khop]')!,
    ban: el.querySelector<O>('[data-ban-tay]')!,
  }));
  const ngon = nhieu('[data-ngon]');
  const bocTay = nhieu('[data-boc-tay]');
  const bocNgon = nhieu('[data-boc-ngon]');
  const [ong, mua, linh, nguoi, tho, dau, net, mai, mieng, mayEl, mayThan, mayLoi, kinh, nhac, conTro, nhanMay, man, toi, keo] = [
    '[data-ong]', '[data-mua]', '[data-linh]', '[data-than-nguoi]', '[data-tho]', '[data-dau]', '[data-net-mat]', '[data-mai]', '[data-mieng]',
    '[data-may]', '[data-may-than]', '[data-may-loi]', '[data-kinh]', '[data-dau-nhac]', '[data-con-tro]', '[data-nhan-may]', '[data-man]', '[data-toi]', '[data-keo]',
  ].map(mot);
  const mocSau = mot('[data-moc-sau]');
  const mocTruoc = mot('[data-moc-truoc]');
  const co = svg.querySelector<O>('[data-co]')!;
  let nhin: [number, number] = [0, 0];
  const goc = `scale(${B.k}) translate(-240 -500)`;

  const veVat = (v: Vat | undefined, o: (typeof vat)[number], chu: string | undefined) => {
    if (!v || v.mo <= 0.004) return hien(o.el, false);
    hien(o.el, true);
    const s = v.s * o.ti;
    o.than.setAttribute('transform', `translate(${v.x.toFixed(1)} ${(v.y - v.cao).toFixed(1)}) rotate(${v.xoay.toFixed(2)}) scale(${(s * (1 + v.bep * 0.6)).toFixed(3)} ${(s * (1 - v.bep)).toFixed(3)})`);
    o.el.style.opacity = v.mo.toFixed(3);
    if (v.sau) o.el.setAttribute('clip-path', 'url(#ph-sau)');
    else o.el.removeAttribute('clip-path');
    if (o.bong) {
      const xa = kep(v.cao / (150 * B.k));
      o.bong.setAttribute('transform', `translate(${v.x.toFixed(1)} ${v.y.toFixed(1)}) scale(${(s * (1 + xa * 0.12)).toFixed(3)})`);
      o.bong.setAttribute('opacity', v.sau ? '0' : (1 - xa * 0.75).toFixed(2));
    }
    if (o.giay) {
      const c = gon(chu ?? '', 8);
      if (o.chu.textContent !== c) {
        o.chu.textContent = c;
        const r = 15 + c.length * 8;
        o.giay.setAttribute('d', `M${-r} -23C${-r * 0.4} -26 ${r * 0.4} -20 ${r} -23L${r} 22C${r * 0.4} 25 ${-r * 0.4} 19 ${-r} 22z`);
      }
    }
  };

  return (k, song) => {
    const { giay: t, noi } = song;
    const { linh: l } = k;
    ong.setAttribute('transform', `translate(${B.w / 2} ${B.h / 2}) scale(${k.ong.z.toFixed(4)}) translate(${(-k.ong.x).toFixed(2)} ${(-k.ong.y).toFixed(2)})`);
    for (const o of vat) veVat(k.vat[o.id], o, k.chu[o.id]);
    khoi.forEach((el, i) => {
      const u = (t * 0.42 + i * 0.37) % 1;
      el.setAttribute('transform', `translate(${(Math.sin(t * 1.7 + i) * 1.6).toFixed(1)} ${(-u * 9).toFixed(1)})`);
      el.style.opacity = t ? Math.sin(Math.PI * u).toFixed(2) : '0.8';
    });
    den.forEach((el, i) => el.setAttribute('opacity', (0.56 + Math.sin(t * 1.3 + i * 2.1) * 0.04 + Math.sin(t * 5.1 + i) * 0.015).toFixed(3)));
    hien(mua, k.mua > 0.01);
    if (k.mua > 0.01) {
      mua.style.opacity = k.mua.toFixed(2);
      const roi = (t * 620) % 400;
      hat.forEach((el, i) => el.setAttribute('transform', `translate(${(-(roi - i * 400) * 0.02).toFixed(1)} ${(roi - i * 400).toFixed(1)})`));
    }

    const hit = Math.sin(t * 1.9);
    const dich = l.nhin ? [kep((l.nhin[0] - l.x) / (B.w * 0.36), -1, 1), kep((l.nhin[1] - (B.mat - 280 * B.k)) / (B.h * 0.5), -1, 1)] : [0, 0];
    const ty = song.buoc > 0.2 || !t ? 1 : 1 - Math.exp(-song.buoc * 9);
    nhin = [nhin[0] + (dich[0] - nhin[0]) * ty, nhin[1] + (dich[1] - nhin[1]) * ty];
    const [gx, gy] = nhin;
    const chim = l.cui * 215;
    linh.setAttribute('transform', `translate(${l.x.toFixed(2)} ${B.mat}) ${goc}`);
    nguoi.setAttribute('transform', `translate(0 ${chim.toFixed(1)}) rotate(${l.nga.toFixed(2)} 240 560)`);
    tho.setAttribute('transform', `translate(0 ${(-hit * 1.6).toFixed(2)})`);
    const noiLinh = noi === 'Linh' ? Math.abs(Math.sin(t * 9.5)) * (0.55 + 0.45 * Math.sin(t * 3.7)) : 0;
    const gat = noi === 'Linh' ? Math.sin(t * 4.2) * 1.4 : 0;
    dau.setAttribute('transform', `translate(${(gx * 5).toFixed(2)} ${(gy * 4 - hit * 2.2 + l.cui * 10).toFixed(2)}) rotate(${(gx * 4 - l.nga * 0.45 + Math.sin(t * 0.83) * 0.9 + gat).toFixed(2)} 240 312)`);
    co.setAttribute('transform', `rotate(${(-gx * 4 + l.nga * 0.45).toFixed(2)} 240 312) translate(${(-gx * 5).toFixed(2)} ${(-gy * 4 - l.cui * 10).toFixed(2)})`);
    net.setAttribute('transform', `translate(${(gx * 8).toFixed(2)} ${(gy * 5).toFixed(2)})`);
    mai.setAttribute('transform', `translate(${(gx * 2.4).toFixed(2)} ${(gy * 1.5).toFixed(2)})`);
    tua.forEach((el, i) => el.setAttribute('transform', `rotate(${(-gx * 5 - l.nga * 0.8 + Math.sin(t * 1.6 + i) * 1.8).toFixed(2)} ${i ? 307 : 173} 206)`));
    const chop = [0.09, 2.75, 2.98].reduce((c, luc) => Math.max(c, t ? 1 - Math.abs((t % 4.7) - luc) / 0.085 : 0), 0);
    const mo = Math.max(0.07, (1 - l.mat.mi * 0.09) * (1 - chop));
    mat.forEach((el) => el.setAttribute('transform', `translate(0 ${(208 * (1 - mo)).toFixed(2)}) scale(1 ${mo.toFixed(3)})`));
    con.forEach((el) => el.setAttribute('transform', `translate(${(gx * 5.4).toFixed(2)} ${(gy * 3.4).toFixed(2)})`));
    const m = l.mat;
    const nhuong = m.may - noiLinh * 1.5;
    may[0].setAttribute('d', `M189 ${182 + nhuong + m.xeo * 4}C197 ${175 + nhuong} 210 ${173 + nhuong - m.xeo * 4} 220 ${178 + nhuong - m.xeo * 8}`);
    may[1].setAttribute('d', `M260 ${178 + nhuong * 1.3 - m.xeo * 8}C270 ${173 + nhuong * 1.3 - m.xeo * 4} 283 ${175 + nhuong * 1.3} 291 ${182 + nhuong * 1.3 + m.xeo * 4}`);
    const y0 = 265 - m.cong * 3;
    const r = 18 - Math.max(m.mo, noiLinh) * 4;
    const tren = y0 + m.cong * 8 - m.mo * 6;
    const duoi = y0 + m.cong * 8 + m.mo * 24 + noiLinh * 15;
    mieng.setAttribute('d', `M${240 - r} ${y0.toFixed(1)}Q240 ${tren.toFixed(1)} ${240 + r} ${y0.toFixed(1)}Q240 ${duoi.toFixed(1)} ${240 - r} ${y0.toFixed(1)}z`);

    const quay = (l.nga * Math.PI) / 180;
    canh.forEach((c, i) => {
      const ben = i ? 1 : -1;
      const [sx, sy] = [ben * 102, 412 - 560 - hit * 1.6];
      const vai: Diem = [240 + sx * Math.cos(quay) - sy * Math.sin(quay), 560 + sx * Math.sin(quay) + sy * Math.cos(quay) + chim];
      const [hx, hy] = l.tay[i];
      const a = gapTay(vai, [240 + (hx - l.x) / B.k, 500 + (hy - B.mat) / B.k], ben);
      c.el.setAttribute('transform', `translate(${l.x.toFixed(2)} ${B.mat}) ${goc}`);
      c.da.forEach((el) => el.setAttribute('d', a.da));
      c.ao.forEach((el) => el.setAttribute('d', a.ao));
      c.gap.setAttribute('d', a.gap);
      c.khop.setAttribute('cx', (vai[0] - ben * 10).toFixed(1));
      c.khop.setAttribute('cy', (vai[1] + 5).toFixed(1));
      const cho = `translate(${a.co[0].toFixed(1)} ${a.co[1].toFixed(1)}) rotate(${a.goc.toFixed(1)}) scale(${ben} 1) translate(0 -10)`;
      c.ban.setAttribute('transform', cho);
      ngon[i].setAttribute('transform', `translate(${l.x.toFixed(2)} ${B.mat}) ${goc} ${cho}`);
      const moc = l.truoc[i] ? mocTruoc : mocSau;
      if (bocTay[i].dataset.o !== String(l.truoc[i])) {
        moc.before(bocTay[i]);
        bocTay[i].dataset.o = String(l.truoc[i]);
      }
      hien(bocNgon[i], l.cam[i]);
      for (const boc of [bocTay[i], bocNgon[i]]) {
        if (l.sau[i]) boc.setAttribute('clip-path', 'url(#ph-sau)');
        else boc.removeAttribute('clip-path');
      }
    });

    const [mx, my, mw] = B.may;
    const noiMay = noi === 'Nhanh' ? Math.sin(t * 13) : 0;
    mayEl.setAttribute('transform', `translate(0 ${(-k.may.nay - Math.abs(noiMay) * 5 * B.k).toFixed(2)})`);
    mayThan.setAttribute('transform', `rotate(${(k.may.nghieng + noiMay * 1.1 + Math.sin(t * 0.7) * 0.25).toFixed(2)} ${mx + mw / 2} ${my + mw * 0.8})`);
    hien(mayLoi, k.loi);
    kinh.setAttribute('fill', k.loi ? '#45202c' : '#1d3b40');
    nhac.setAttribute('fill', k.loi ? '#ff9a86' : '#7fd9bb');
    conTro.style.opacity = t % 1.1 > 0.6 ? '0.15' : '1';
    hien(nhanMay, k.nhanMay);
    const chu = gon(k.man, 16);
    if (man.textContent !== chu) man.textContent = chu;
    man.setAttribute('font-size', String(mw * (k.nhanMay ? 0.2 : 0.24) * (chu.length > 6 ? 0.38 : chu.length > 4 ? 0.72 : 1)));
    man.setAttribute('y', String(my + mw * (300 / 340) * (k.nhanMay ? 0.53 : 0.49)));
    man.setAttribute('fill', k.loi ? '#ffb3a0' : '#b6f5dc');
    toi.setAttribute('opacity', k.toi.toFixed(3));
    const tien = k.chu.keo ?? '0';
    if (keo.textContent !== tien) keo.textContent = tien;
  };
}
