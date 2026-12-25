import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [, , vao, dsCanh] = process.argv;
if (!vao) {
  console.error('node nen.mjs <thư mục đã quay> [cảnh,cảnh]');
  process.exit(2);
}
const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend');
const RA = path.join(FRONTEND, 'public/quan-may/phim');
const VET = path.join(FRONTEND, 'src/lib/phim/vet-dem.json');
const MAU = 'scale=1080:720:in_range=full:out_range=limited,format=yuv420p';
const ff = (...o) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...o], { stdio: 'inherit' });

const canh =
  dsCanh?.split(',') ??
  fs
    .readdirSync(vao)
    .filter((x) => x.endsWith('.mp4'))
    .map((x) => x.slice(0, -4));
fs.mkdirSync(RA, { recursive: true });
for (const ten of canh) {
  const goc = path.join(vao, `${ten}.mp4`);
  const ra = (duoi) => path.join(RA, `${ten}${duoi}`);
  const hinh = Number(
    execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=nb_frames', '-of', 'csv=p=0', goc]),
  );
  ff(
    '-i',
    goc,
    '-vf',
    MAU,
    '-an',
    '-c:v',
    'libvpx-vp9',
    '-b:v',
    '0',
    '-crf',
    '41',
    '-g',
    '30',
    '-row-mt',
    '1',
    '-deadline',
    'good',
    '-cpu-used',
    '2',
    '-aq-mode',
    '0',
    '-color_range',
    'tv',
    ra('.webm'),
  );
  ff(
    '-i',
    goc,
    '-vf',
    MAU,
    '-an',
    '-c:v',
    'libx264',
    '-profile:v',
    'high',
    '-level',
    '3.1',
    '-preset',
    'slow',
    '-tune',
    'animation',
    '-crf',
    '27',
    '-g',
    '30',
    '-color_range',
    'tv',
    '-movflags',
    '+faststart',
    ra('.mp4'),
  );
  ff('-i', goc, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '78', ra('-dau.webp'));
  ff('-i', goc, '-vf', `select=eq(n\\,${hinh - 1})`, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '78', ra('-cuoi.webp'));
  console.log(ten, hinh, 'hình');
}

const DEM = ['dem-khop', 'dem-lech'];
if (DEM.every((x) => fs.existsSync(path.join(vao, `${x}.json`)))) {
  const vet = {};
  for (const doan of DEM) {
    const khung = JSON.parse(fs.readFileSync(path.join(vao, `${doan}.json`), 'utf8'));
    vet[doan] = {};
    for (const cho of ['so0', 'so7', 'man', 'keo'])
      vet[doan][cho] = khung.flatMap((k, i) => (i && JSON.stringify(k[cho]) === JSON.stringify(khung[i - 1][cho]) ? [] : [[i, k[cho]]]));
  }
  fs.writeFileSync(VET, `${JSON.stringify(vet)}\n`);
  console.log('đã ghi vet-dem.json');
}
