/**
 * 用贴近微信 API 的 wx.request 模拟层验证客户小程序数据访问层。
 * 用法：node scripts/test_frontend_api.js
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createBackend } = require('../server/src/app');

const memory = {};
let baseUrl = '';

function responseData(response, text) {
    const type = response.headers.get('content-type') || '';
    return type.includes('application/json') ? JSON.parse(text) : text;
}

global.wx = {
    getStorageSync(key) {
        return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : '';
    },
    setStorageSync(key, value) {
        memory[key] = value;
    },
    request(options) {
        fetch(options.url, {
            method: options.method || 'GET',
            headers: options.header || {},
            body: options.data === undefined ? undefined : JSON.stringify(options.data),
        }).then(async (response) => {
            const text = await response.text();
            options.success({
                statusCode: response.status,
                data: responseData(response, text),
            });
        }).catch(options.fail);
    },
};

const store = require('../app/utils/store');
const { fetchTrucks, fetchSettings } = require('../app/utils/trucks');

async function main() {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'evt-frontend-api-test-'));
    const backend = createBackend({
        dbPath: path.join(tempRoot, 'test.sqlite'),
        uploadDir: path.join(tempRoot, 'uploads'),
        quiet: true,
    });

    try {
        const address = await backend.listen(0, '127.0.0.1');
        baseUrl = `http://127.0.0.1:${address.port}`;
        memory.evt_api_base_url = baseUrl;

        const trucks = await fetchTrucks();
        assert.equal(trucks.length, 5);
        console.log('  ok - 车型从后端数据库读取');

        const settings = await fetchSettings();
        assert.equal(settings.brand.name, '绿途新能源重卡');
        assert.ok(settings.homepage.hero.titleLine1);
        assert.ok(settings.homepage.reasons.length >= 1);
        console.log('  ok - 品牌和首页配置从后端数据库读取');

        const addedLead = await store.addLead({
            name: '测试客户',
            phone: '13800138000',
            truck: trucks[0].name,
            need: '港口倒短',
            source: '前端接口测试',
        });
        assert.equal(addedLead.ok, true);
        const storedLeads = backend.database.listLeads();
        assert.equal(storedLeads.length, 1);
        assert.equal(storedLeads[0].name, '测试客户');
        console.log('  ok - 客户留资写入商家数据库');

        assert.equal((await store.listMedia()).length, 0);
        console.log('  ok - 客户只读取商家发布的实拍素材');

        const messages = [
            { id: 'welcome', role: 'assistant', text: '欢迎', quickReplies: ['推荐车型'], needLead: false, ts: Date.now() },
        ];
        await store.saveChat(messages);
        const savedChat = await store.loadChat();
        assert.equal(savedChat.length, 1);
        await store.clearChat();
        assert.equal((await store.loadChat()).length, 0);
        console.log('  ok - 聊天记录保存、读取、清空');

        console.log('\n前端数据层与真实后端联调通过：5 项');
    } finally {
        await backend.close();
        const absoluteTemp = path.resolve(tempRoot);
        const absoluteSystemTemp = path.resolve(os.tmpdir());
        if (absoluteTemp.startsWith(`${absoluteSystemTemp}${path.sep}`)) {
            fs.rmSync(absoluteTemp, { recursive: true, force: true });
        }
    }
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
