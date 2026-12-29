const path = require('node:path');
const { loadEnv } = require('./env');
const { createBackend } = require('./app');

loadEnv();

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '0.0.0.0';
const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'evt.sqlite');
const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads');
const backend = createBackend({ dbPath, uploadDir });

backend.listen(port, host).then(() => {
    console.log(`新能源重卡 API 已启动：http://127.0.0.1:${port}`);
    console.log(`健康检查：http://127.0.0.1:${port}/api/health`);
    console.log(`Vue 3 管理后台：http://127.0.0.1:5173`);
    console.log(`数据库：${path.resolve(dbPath)}`);
}).catch((error) => {
    console.error('服务启动失败：', error);
    process.exit(1);
});

function shutdown() {
    backend.close().finally(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
