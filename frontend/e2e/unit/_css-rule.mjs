export const boChuThich = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ');

export function selCua(tho) {
  return tho.slice(tho.lastIndexOf(';') + 1)
    .split(',').map((s) => s.trim()).filter(Boolean);
}

export function moiRule(van) {
  const ma = boChuThich(van);
  const ra = [];
  for (const mm of ma.matchAll(/@media([^{]*)\{([\s\S]*?)\n\}/g)) {
    for (const m of mm[2].matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
      ra.push({ sels: selCua(m[1]), than: m[2], media: mm[1].trim() });
    }
  }
  const ngoai = ma.replace(/@media[^{]*\{[\s\S]*?\n\}/g, ' ');
  for (const m of ngoai.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    ra.push({ sels: selCua(m[1]), than: m[2], media: null });
  }
  return ra;
}

export const px = (than, prop) => {
  const m = new RegExp(`(?:^|[;{\\s])${prop}\\s*:\\s*([\\d.]+)px`).exec(than);
  return m ? parseFloat(m[1]) : null;
};

export const phanTram = (than, prop) => new RegExp(`${prop}\\s*:\\s*100%`).test(than);
