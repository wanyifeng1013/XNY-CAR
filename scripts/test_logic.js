/**
 * 本地逻辑冒烟测试（不依赖微信开发者工具）。
 * 用法：node scripts/test_logic.js
 */
const assert = require('assert');
const path = require('path');

// ---- 模拟小程序本地存储；服务端数据由 server/test 的接口测试覆盖 ----
const memory = {};
global.wx = {
    getStorageSync(key) {
        return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : '';
    },
    setStorageSync(key, value) {
        memory[key] = JSON.parse(JSON.stringify(value));
    },
};

const advisor = require(path.join(__dirname, '..', 'app', 'utils', 'advisor.js'));
const store = require(path.join(__dirname, '..', 'app', 'utils', 'store.js'));
const { formatShort, formatTime } = require(path.join(__dirname, '..', 'app', 'utils', 'format.js'));

let passed = 0;
async function check(name, fn) {
    await fn();
    passed += 1;
    console.log('  ok -', name);
}

const cases = [
    ['你好', /AI 选车顾问/],
    ['续航能跑多远', /260–300 km/],
    ['充电 / 换电方便吗', /换电/],
    ['比柴油车省多少钱', /一年约省 12 万/],
    ['购车多少钱', /32\.8 万起/],
    ['首付最低多少', /首付最低 15%/],
    ['有哪些补贴', /购置税/],
    ['质保怎么样', /8 年或 40 万公里/],
    ['推荐一款车', /缩小到 1–2 款/],
    ['我跑港口倒短', /X6/],
    ['我跑长途干线', /X8/],
    ['我跑工地矿山', /D5/],
    ['单程 180 公里', /X8/],
    ['单程 420 公里', /M4/],
    ['X6 怎么样', /X6 纯电牵引车/],
    ['预约顾问回电', /留下您的称呼和手机号/],
    ['保养贵不贵', /保养/],
    ['随便问个奇怪问题', /一对一/],
];

async function main() {
    console.log('顾问问答：');
    for (const [input, pattern] of cases) {
        await check(`「${input}」`, () => {
            const result = advisor.reply(input);
            assert.ok(pattern.test(result.text), `没有命中 ${pattern}：${result.text.slice(0, 40)}`);
            assert.ok(Array.isArray(result.quickReplies));
        });
    }

    console.log('前端表单与辅助逻辑：');
    await check('姓名必填', async () => {
        const result = await store.addLead({ name: '', phone: '13800138000' });
        assert.strictEqual(result.ok, false);
    });
    await check('手机号校验', async () => {
        const first = await store.addLead({ name: '王师傅', phone: '12345' });
        const second = await store.addLead({ name: '王师傅', phone: '23800138000' });
        assert.strictEqual(first.ok, false);
        assert.strictEqual(second.ok, false);
    });
    await check('跨页面预置问题只消费一次', () => {
        store.setPendingAsk('比柴油车省多少钱');
        assert.strictEqual(store.takePendingAsk(), '比柴油车省多少钱');
        assert.strictEqual(store.takePendingAsk(), '');
    });
    await check('时间格式化', () => {
        assert.ok(/^\d{2}-\d{2} \d{2}:\d{2}$/.test(formatShort(Date.now())));
        assert.ok(/^\d{1,2}月\d{1,2}日 \d{2}:\d{2}$/.test(formatTime(Date.now())));
    });

    console.log(`\n全部通过：${passed} 项`);
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
