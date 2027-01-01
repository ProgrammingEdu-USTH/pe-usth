const os = require('os');
const { spawn } = require('child_process');

if (!process.env.UV_THREADPOOL_SIZE) {
  const cores = os.cpus().length || 4;
  process.env.UV_THREADPOOL_SIZE = String(Math.max(4, Math.min(16, cores)));
}

const [cmd, ...rest] = process.argv.slice(2);
if (!cmd) {
  console.error('Cách dùng: node scripts/with-env.js <lệnh> [tham số...]');
  process.exit(1);
}

console.log(`[with-env] UV_THREADPOOL_SIZE=${process.env.UV_THREADPOOL_SIZE} (máy có ${os.cpus().length} nhân)`);

const needsShell = process.platform === 'win32' && !/^node(\.exe)?$/i.test(cmd);
const argv = needsShell
  ? rest.map((a) => (/[\s&|<>^]/.test(a) && !/^".*"$/.test(a) ? `"${a}"` : a))
  : rest;

const child = spawn(cmd, argv, { stdio: 'inherit', shell: needsShell, env: process.env });
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
