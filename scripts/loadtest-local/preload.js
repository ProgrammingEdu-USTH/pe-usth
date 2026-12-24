// Nạp trước app: trỏ driver Neon sang wsproxy cục bộ. KHÔNG sửa mã repo.
const { neonConfig } = require(require('path').join(__dirname, '../../node_modules/@neondatabase/serverless'));
neonConfig.wsProxy = (host, port) => `127.0.0.1:5488/v1?address=${host}:${port}`;
neonConfig.useSecureWebSocket = false;
neonConfig.pipelineTLS = false;
neonConfig.pipelineConnect = false;
