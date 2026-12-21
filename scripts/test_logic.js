/**
 * 本地逻辑冒烟测试（不依赖微信开发者工具）。
 * 用法：node scripts/test_logic.js
 */
const assert = require('assert');
const path = require('path');

// ---- 模拟小程序存储，供 utils/store.js 使用 ----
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
function check(name, fn) {
    fn();
    passed += 1;
    console.log('  ok -', name);
}

console.log('顾问问答：');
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
cases.forEach(([input, pattern]) => {
    check(`「${input}」`, () => {
        const result = advisor.reply(input);
        assert.ok(pattern.test(result.text), `没有命中 ${pattern}：${result.text.slice(0, 40)}`);
        assert.ok(Array.isArray(result.quickReplies));
    });
});

console.log('线索与素材存储：');
check('空数据初始为空', () => {
    assert.deepStrictEqual(store.listLeads(), []);
    assert.deepStrictEqual(store.listMedia(), []);
});
check('姓名必填', () => {
    const r = store.addLead({ name: '', phone: '13800138000' });
    assert.strictEqual(r.ok, false);
});
check('手机号校验', () => {
    assert.strictEqual(store.addLead({ name: '王师傅', phone: '12345' }).ok, false);
    assert.strictEqual(store.addLead({ name: '王师傅', phone: '23800138000' }).ok, false);
});
check('提交线索成功并按时间倒序', () => {
    const first = store.addLead({ name: '王师傅', phone: '13800138000', truck: 'X6 纯电牵引车', need: '港口倒短', source: '首页' });
    const second = store.addLead({ name: '李经理', phone: '13900139000', source: 'AI顾问' });
    assert.strictEqual(first.ok, true);
    assert.strictEqual(second.ok, true);
    const list = store.listLeads();
    assert.strictEqual(list.length, 2);
    assert.strictEqual(list[0].name, '李经理');
    assert.strictEqual(second.data.truck, '暂未确定');
});
check('删除线索', () => {
    const target = store.listLeads()[0];
    assert.strictEqual(store.removeLead(target.id).ok, true);
    assert.strictEqual(store.listLeads().length, 1);
    assert.strictEqual(store.removeLead(target.id).ok, true);
    assert.strictEqual(store.listLeads().length, 1);
});
check('素材新增 / 读取 / 删除', () => {
    const added = store.addMedia([
        { type: 'image', filePath: 'wxfile://usr/a.jpg', persisted: true },
        { type: 'video', filePath: 'wxfile://usr/b.mp4', poster: 'wxfile://usr/b.jpg', persisted: true },
    ]);
    assert.strictEqual(added.ok, true);
    assert.strictEqual(store.listMedia().length, 2);
    assert.strictEqual(store.listMedia()[0].type, 'image');
    store.removeMedia(store.listMedia()[1].id);
    assert.strictEqual(store.listMedia().length, 1);
    assert.strictEqual(store.listMedia()[0].type, 'image');
});
check('聊天记录保存并限制长度', () => {
    const many = [];
    for (let i = 0; i < 80; i += 1) {
        many.push({ id: `m${i}`, role: 'user', text: 'hi' });
    }
    const saved = store.saveChat(many);
    assert.strictEqual(saved.length, 60);
    assert.strictEqual(store.loadChat().length, 60);
    store.clearChat();
    assert.strictEqual(store.loadChat().length, 0);
});
check('跨页面预置问题只消费一次', () => {
    store.setPendingAsk('比柴油车省多少钱');
    assert.strictEqual(store.takePendingAsk(), '比柴油车省多少钱');
    assert.strictEqual(store.takePendingAsk(), '');
});
check('时间格式化', () => {
    assert.ok(/^\d{2}-\d{2} \d{2}:\d{2}$/.test(formatShort(Date.now())));
    assert.ok(/^\d{1,2}月\d{1,2}日 \d{2}:\d{2}$/.test(formatTime(Date.now())));
});

console.log(`\n全部通过：${passed} 项`);
