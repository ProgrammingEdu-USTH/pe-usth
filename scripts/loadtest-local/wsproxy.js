// ws: cài tạm `npm i --no-save ws` (không thêm vào package.json).
// Proxy WebSocket -> TCP để driver @neondatabase/serverless nói chuyện với Postgres CỤC BỘ.
// DELAY_MS: trễ thêm mỗi chiều (mô phỏng khoảng cách mạng app <-> DB). RTT ≈ 2 × DELAY_MS.
const { WebSocketServer } = require('ws');
const net = require('net');
const D = Number(process.env.DELAY_MS || 0);
const later = (f) => (D ? setTimeout(f, D) : f());
const wss = new WebSocketServer({ port: 5488 });
wss.on('connection', (ws, req) => {
  const u = new URL(req.url, 'http://x');
  const [host, port] = (u.searchParams.get('address') || '127.0.0.1:5432').split(':');
  const sock = net.connect(Number(port), host);
  sock.on('data', (d) => later(() => ws.readyState === 1 && ws.send(d)));
  ws.on('message', (d) => later(() => sock.write(d)));
  sock.on('close', () => later(() => ws.close())); ws.on('close', () => later(() => sock.destroy()));
  sock.on('error', () => ws.close()); ws.on('error', () => sock.destroy());
});
console.log('wsproxy :5488 delay', D);
