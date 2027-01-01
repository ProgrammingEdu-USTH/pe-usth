#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PHIEN_BAN = '1.6.7';
const CHO_PHEP = ['init', 'index', 'sync', 'status', 'query', 'explore', 'node', 'files', 'callers', 'callees', 'impact', 'affected', 'cycles', 'uninit'];
const GOC = fileURLToPath(new URL('..', import.meta.url));
const [lenh, ...con] = process.argv.slice(2);

if (!CHO_PHEP.includes(lenh)) {
  console.error(`Dùng: node scripts/codegraph.mjs <${CHO_PHEP.join(' | ')}> …\nLệnh khác bị chặn, xem docs/codegraph.md.`);
  process.exit(2);
}

const r = spawnSync('npx', ['--yes', `@colbymchenry/codegraph@${PHIEN_BAN}`, lenh, ...con], {
  cwd: GOC,
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: {
    ...process.env,
    DO_NOT_TRACK: '1',
    CODEGRAPH_TELEMETRY: '0',
    CODEGRAPH_NO_UPDATE_CHECK: '1',
    CODEGRAPH_NO_DOWNLOAD: '1',
    npm_config_ignore_scripts: 'true',
  },
});
process.exit(r.status ?? 1);
