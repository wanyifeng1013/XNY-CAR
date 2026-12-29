/**
 * 真机验收前的真实局域网链路预检。
 * 会临时写入一条线索、一张测试图片和一个隔离会话，完成后全部清理。
 * 用法：node scripts/test_real_device_preflight.js
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function loadServerEnv() {
    const envPath = path.join(__dirname, '..', 'server', '.env');
    if (!fs.existsSync(envPath)) return {};
    const result = {};
    fs.readFileSync(envPath, 'utf8').split(/\r?\n/).forEach((line) => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) return;
        const index = trimmed.indexOf('=');
        result[trimmed.slice(0, index).trim()] = trimmed.slice(index + 1).trim();
    });
    return result;
}

const env = loadServerEnv();
const base = (process.env.TEST_BASE_URL || 'http://192.168.1.22:3000').replace(/\/$/, '');
const username = process.env.ADMIN_USERNAME || env.ADMIN_USERNAME || 'admin';
const password = process.env.ADMIN_PASSWORD || env.ADMIN_PASSWORD || 'EvTruck@2026';
const stamp = Date.now();
const cleanup = [];
let token = '';

async function jsonRequest(pathname, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (options.body && !(options.body instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
    }
    const response = await fetch(`${base}${pathname}`, {
        ...options,
        headers,
        body: options.body instanceof FormData
            ? options.body
            : options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    let payload = null;
    try {
        payload = await response.json();
    } catch (_) {
        payload = null;
    }
    return { response, payload };
}

async function pass(name, fn) {
    await fn();
    console.log(`  PASS - ${name}`);
}

async function main() {
    console.log(`真机局域网预检：${base}\n`);

    await pass('局域网健康检查和数据库连接', async () => {
        const { response, payload } = await jsonRequest('/api/health');
        assert.equal(response.status, 200);
        assert.equal(payload.data.status, 'up');
        assert.equal(payload.data.database, 'connected');
    });

    await pass('客户公开数据可读取', async () => {
        const trucks = await jsonRequest('/api/trucks');
        const settings = await jsonRequest('/api/settings');
        const media = await jsonRequest('/api/media');
        assert.ok(trucks.payload.data.length >= 1);
        assert.ok(settings.payload.data.brand.name);
        assert.ok(Array.isArray(media.payload.data));
    });

    await pass('客户不能读取线索或直接上传素材', async () => {
        assert.equal((await jsonRequest('/api/leads')).response.status, 404);
        assert.equal((await jsonRequest('/api/media', { method: 'POST' })).response.status, 404);
        assert.equal((await jsonRequest('/api/chat')).response.status, 400);
    });

    await pass('管理员登录', async () => {
        const { response, payload } = await jsonRequest('/api/admin/login', {
            method: 'POST',
            body: { username, password },
        });
        assert.equal(response.status, 200);
        assert.ok(payload.data.token.length >= 32);
        token = payload.data.token;
    });

    await pass('客户留资写入，后台可跟进并同步', async () => {
        const created = await jsonRequest('/api/leads', {
            method: 'POST',
            body: {
                name: '真机预检客户',
                phone: '13800138000',
                truck: 'X6 纯电牵引车',
                need: '真机验收自动创建，可删除',
                source: '真机预检',
            },
        });
        assert.equal(created.response.status, 201);
        const id = created.payload.data.id;
        cleanup.push(() => jsonRequest(`/api/admin/leads/${id}`, { method: 'DELETE' }));

        const adminLeads = await jsonRequest('/api/admin/leads');
        assert.ok(adminLeads.payload.data.some((item) => item.id === id));
        const followed = await jsonRequest(`/api/admin/leads/${id}`, {
            method: 'PATCH',
            body: { status: 'following', remark: '真机预检跟进记录' },
        });
        assert.equal(followed.payload.data.status, 'following');
        assert.equal(followed.payload.data.remark, '真机预检跟进记录');
    });

    await pass('商家上传素材，客户首页接口立即可见', async () => {
        const form = new FormData();
        form.append('title', '真机预检图片');
        form.append(
            'file',
            new Blob([Buffer.from([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' }),
            `preflight-${stamp}.jpg`
        );
        const uploaded = await jsonRequest('/api/admin/media', { method: 'POST', body: form });
        assert.equal(uploaded.response.status, 201);
        const id = uploaded.payload.data.id;
        cleanup.push(() => jsonRequest(`/api/admin/media/${id}`, { method: 'DELETE' }));

        const publicMedia = await jsonRequest('/api/media');
        assert.ok(publicMedia.payload.data.some((item) => item.id === id));
        const fileResponse = await fetch(uploaded.payload.data.fileUrl);
        assert.equal(fileResponse.status, 200);
    });

    await pass('不同客户顾问会话相互隔离', async () => {
        const clientA = `preflight_a_${stamp}`;
        const clientB = `preflight_b_${stamp}`;
        cleanup.push(() => jsonRequest('/api/chat', {
            method: 'PUT',
            headers: { 'X-Client-Id': clientA },
            body: { messages: [] },
        }));
        cleanup.push(() => jsonRequest('/api/chat', {
            method: 'PUT',
            headers: { 'X-Client-Id': clientB },
            body: { messages: [] },
        }));
        const saved = await jsonRequest('/api/chat', {
            method: 'PUT',
            headers: { 'X-Client-Id': clientA },
            body: {
                messages: [{
                    id: `preflight-${stamp}`,
                    role: 'user',
                    text: '真机预检会话',
                    quickReplies: [],
                    needLead: false,
                    ts: Date.now(),
                }],
            },
        });
        assert.equal(saved.payload.data[0].clientId, clientA);
        const own = await jsonRequest('/api/chat', { headers: { 'X-Client-Id': clientA } });
        const other = await jsonRequest('/api/chat', { headers: { 'X-Client-Id': clientB } });
        assert.equal(own.payload.data[0].text, '真机预检会话');
        assert.deepEqual(other.payload.data, []);
    });

    for (const task of cleanup.reverse()) {
        await task().catch(() => {});
    }
    if (token) await jsonRequest('/api/admin/logout', { method: 'POST' }).catch(() => {});
    console.log('\n全部预检通过，测试数据已清理。');
}

main().catch(async (error) => {
    for (const task of cleanup.reverse()) {
        await task().catch(() => {});
    }
    console.error('\n预检失败：', error);
    process.exit(1);
});
