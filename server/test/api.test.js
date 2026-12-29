const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createBackend } = require('../src/app');

test('客户小程序只开放浏览、留资和隔离的顾问会话', async () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'evt-server-test-'));
    const backend = createBackend({
        dbPath: path.join(tempRoot, 'test.sqlite'),
        uploadDir: path.join(tempRoot, 'uploads'),
        quiet: true,
    });
    const address = await backend.listen(0, '127.0.0.1');
    const base = `http://127.0.0.1:${address.port}`;

    try {
        const health = await fetch(`${base}/api/health`).then((res) => res.json());
        assert.equal(health.ok, true);
        assert.equal(health.data.stats.trucks, 5);

        const trucks = await fetch(`${base}/api/trucks`).then((res) => res.json());
        assert.equal(trucks.ok, true);
        assert.equal(trucks.data.length, 5);
        assert.equal(trucks.data[0].id, 'x6');

        const invalid = await fetch(`${base}/api/leads`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ name: '测试客户', phone: '123' }),
        });
        assert.equal(invalid.status, 422);

        const createdLead = await fetch(`${base}/api/leads`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                name: '测试客户',
                phone: '13800138000',
                truck: 'X6 纯电牵引车',
                source: '自动化测试',
            }),
        }).then((res) => res.json());
        assert.equal(createdLead.ok, true);
        assert.equal(createdLead.data.phone, '13800138000');

        // 客户端不能读取、删除线索，也不能绕过商家后台直接上传或删除素材。
        assert.equal((await fetch(`${base}/api/leads`)).status, 404);
        assert.equal((await fetch(`${base}/api/leads/${createdLead.data.id}`, { method: 'DELETE' })).status, 404);
        assert.equal((await fetch(`${base}/api/media`, { method: 'POST' })).status, 404);
        assert.equal((await fetch(`${base}/api/media/fake`, { method: 'DELETE' })).status, 404);

        const clientA = 'client_alpha_12345';
        const clientB = 'client_beta_67890';
        assert.equal((await fetch(`${base}/api/chat`)).status, 400);

        const messages = [
            {
                id: 'welcome',
                role: 'assistant',
                text: '欢迎',
                quickReplies: ['推荐车型'],
                needLead: false,
                ts: Date.now(),
            },
        ];
        const savedChat = await fetch(`${base}/api/chat`, {
            method: 'PUT',
            headers: {
                'content-type': 'application/json',
                'x-client-id': clientA,
            },
            body: JSON.stringify({ messages }),
        }).then((res) => res.json());
        assert.equal(savedChat.ok, true);
        assert.equal(savedChat.data[0].clientId, clientA);

        const chat = await fetch(`${base}/api/chat`, {
            headers: { 'x-client-id': clientA },
        }).then((res) => res.json());
        assert.equal(chat.data.length, 1);
        assert.deepEqual(chat.data[0].quickReplies, ['推荐车型']);
        const otherCustomerChat = await fetch(`${base}/api/chat`, {
            headers: { 'x-client-id': clientB },
        }).then((res) => res.json());
        assert.deepEqual(otherCustomerChat.data, []);
    } finally {
        await backend.close();
        const absoluteTemp = path.resolve(tempRoot);
        const absoluteSystemTemp = path.resolve(os.tmpdir());
        if (absoluteTemp.startsWith(`${absoluteSystemTemp}${path.sep}`)) {
            fs.rmSync(absoluteTemp, { recursive: true, force: true });
        }
    }
});

test('Vue 管理后台登录、编辑和公开接口同步', async () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'evt-admin-test-'));
    const adminDistDir = path.join(tempRoot, 'admin-dist');
    fs.mkdirSync(path.join(adminDistDir, 'assets'), { recursive: true });
    fs.writeFileSync(path.join(adminDistDir, 'index.html'), '<!doctype html><div id="app">Vue Admin</div>');
    fs.writeFileSync(path.join(adminDistDir, 'assets', 'app.js'), 'console.log("admin")');
    const backend = createBackend({
        dbPath: path.join(tempRoot, 'test.sqlite'),
        uploadDir: path.join(tempRoot, 'uploads'),
        adminDistDir,
        adminUsername: 'admin',
        adminPassword: 'TestPass123!',
        quiet: true,
    });
    const address = await backend.listen(0, '127.0.0.1');
    const base = `http://127.0.0.1:${address.port}`;

    try {
        const adminPage = await fetch(`${base}/`);
        assert.equal(adminPage.headers.get('content-type'), 'text/html; charset=utf-8');
        assert.match(await adminPage.text(), /Vue Admin/);
        const adminAsset = await fetch(`${base}/assets/app.js`);
        assert.equal(adminAsset.status, 200);
        assert.match(adminAsset.headers.get('content-type'), /javascript/);

        const unauthorized = await fetch(`${base}/api/admin/dashboard`);
        assert.equal(unauthorized.status, 401);

        const denied = await fetch(`${base}/api/admin/login`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ username: 'admin', password: 'wrong' }),
        });
        assert.equal(denied.status, 401);

        const session = await fetch(`${base}/api/admin/login`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ username: 'admin', password: 'TestPass123!' }),
        }).then((res) => res.json());
        assert.equal(session.ok, true);
        assert.ok(session.data.token.length >= 32);
        const headers = {
            authorization: `Bearer ${session.data.token}`,
            'content-type': 'application/json',
        };

        const dashboard = await fetch(`${base}/api/admin/dashboard`, { headers }).then((res) => res.json());
        assert.equal(dashboard.data.stats.trucks, 5);
        assert.equal(dashboard.data.leadStatus.new, 0);

        const truckPayload = {
            id: 'x9',
            model: 'X9',
            name: 'X9 测试牵引车',
            category: '牵引车',
            tag: '后台新建',
            sceneTag: '测试干线',
            price: '38.8 万起',
            priceNote: '测试价格说明',
            range: '500 km',
            rangeValue: 500,
            battery: '650 kWh 磷酸铁锂',
            batteryShort: '650 kWh',
            powerShort: '544 马力',
            charge: '45 分钟快充',
            power: '544 马力 · 400 kW',
            load: '最大总重 49 吨',
            warranty: '8 年 / 40 万公里',
            highlights: ['后台新建测试车型', '小程序接口实时同步'],
            suitable: '自动化测试线路',
            coverFrom: '#147a66',
            coverTo: '#0a3d33',
            sortOrder: 9,
        };
        const createdTruck = await fetch(`${base}/api/admin/trucks`, {
            method: 'POST',
            headers,
            body: JSON.stringify(truckPayload),
        }).then((res) => res.json());
        assert.equal(createdTruck.ok, true);

        const publicTruck = await fetch(`${base}/api/trucks/x9`).then((res) => res.json());
        assert.equal(publicTruck.data.name, 'X9 测试牵引车');

        const updatedTruck = await fetch(`${base}/api/admin/trucks/x9`, {
            method: 'PUT',
            headers,
            body: JSON.stringify(Object.assign({}, truckPayload, { name: 'X9 已编辑牵引车' })),
        }).then((res) => res.json());
        assert.equal(updatedTruck.data.name, 'X9 已编辑牵引车');
        assert.equal((await fetch(`${base}/api/trucks/x9`).then((res) => res.json())).data.name, 'X9 已编辑牵引车');

        const lead = await fetch(`${base}/api/leads`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ name: '后台测试客户', phone: '13900139000', truck: 'X9 已编辑牵引车' }),
        }).then((res) => res.json());
        const updatedLead = await fetch(`${base}/api/admin/leads/${lead.data.id}`, {
            method: 'PATCH',
            headers,
            body: JSON.stringify({ status: 'following', remark: '已约定次日回电' }),
        }).then((res) => res.json());
        assert.equal(updatedLead.data.status, 'following');
        assert.equal(updatedLead.data.remark, '已约定次日回电');

        const settings = await fetch(`${base}/api/admin/settings`, { headers }).then((res) => res.json());
        settings.data.brand.name = '后台已更新品牌';
        settings.data.homepage.hero.titleLine1 = '后台编辑后的主标题';
        const savedSettings = await fetch(`${base}/api/admin/settings`, {
            method: 'PUT',
            headers,
            body: JSON.stringify(settings.data),
        }).then((res) => res.json());
        assert.equal(savedSettings.data.brand.name, '后台已更新品牌');
        const publicSettings = await fetch(`${base}/api/settings`).then((res) => res.json());
        assert.equal(publicSettings.data.homepage.hero.titleLine1, '后台编辑后的主标题');

        const form = new FormData();
        form.append('title', '后台上传素材');
        form.append(
            'file',
            new Blob([Buffer.from([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' }),
            'admin-sample.jpg'
        );
        const uploaded = await fetch(`${base}/api/admin/media`, {
            method: 'POST',
            headers: { authorization: `Bearer ${session.data.token}` },
            body: form,
        }).then((res) => res.json());
        assert.equal(uploaded.data.title, '后台上传素材');
        assert.equal((await fetch(`${base}/api/media`).then((res) => res.json())).data.length, 1);

        const videoForm = new FormData();
        videoForm.append('title', '后台视频素材');
        videoForm.append(
            'file',
            new Blob([Buffer.from('preflight-video')], { type: 'video/mp4' }),
            'admin-sample.mp4'
        );
        const uploadedVideo = await fetch(`${base}/api/admin/media`, {
            method: 'POST',
            headers: { authorization: `Bearer ${session.data.token}` },
            body: videoForm,
        }).then((res) => res.json());
        assert.equal(uploadedVideo.data.type, 'video');
        const publicMedia = await fetch(`${base}/api/media`).then((res) => res.json());
        assert.equal(publicMedia.data.length, 2);
        assert.ok(publicMedia.data.some((item) => item.type === 'video' && item.title === '后台视频素材'));

        await fetch(`${base}/api/admin/chat`, {
            method: 'DELETE',
            headers,
        });
        assert.deepEqual((await fetch(`${base}/api/admin/chat`, { headers }).then((res) => res.json())).data, []);

        assert.equal((await fetch(`${base}/api/admin/trucks/x9`, { method: 'DELETE', headers })).status, 200);
        assert.equal((await fetch(`${base}/api/trucks/x9`)).status, 404);
        assert.equal((await fetch(`${base}/api/admin/logout`, { method: 'POST', headers })).status, 200);
        assert.equal((await fetch(`${base}/api/admin/dashboard`, { headers })).status, 401);
    } finally {
        await backend.close();
        const absoluteTemp = path.resolve(tempRoot);
        const absoluteSystemTemp = path.resolve(os.tmpdir());
        if (absoluteTemp.startsWith(`${absoluteSystemTemp}${path.sep}`)) {
            fs.rmSync(absoluteTemp, { recursive: true, force: true });
        }
    }
});
