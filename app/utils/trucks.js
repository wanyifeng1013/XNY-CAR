const api = require('./api');

/**
 * 品牌与车型资料（示例数据）
 *
 * 换成您自己的品牌和车型，只需要改下面这些文字：
 * - BRAND：品牌名、标语
 * - TRUCKS：每一款车的名称、卖点、参数、参考价、封面渐变色
 * 页面里不会再硬编码任何车型或价格，改这里就全部生效。
 */

const BRAND = {
    name: '绿途新能源重卡',
    shortName: '绿途重卡',
    slogan: '每一公里，都在为您省钱',
    tagline: '纯电 · 换电 · 增程，一站式选车、测算与试驾预约',
    serviceHours: '顾问在线 08:30 - 20:00',
};

const TRUCKS = [
    {
        id: 'x6',
        model: 'X6',
        name: 'X6 纯电牵引车',
        category: '牵引车',
        tag: '倒短首选',
        sceneTag: '港口 · 钢厂 · 砂石倒短',
        price: '32.8 万起',
        priceNote: '补贴后参考价，走厂家金融首付 15% 起',
        range: '260–300 km',
        rangeValue: 280,
        battery: '282 / 350 kWh 磷酸铁锂',
        batteryShort: '282 / 350 kWh',
        powerShort: '490 马力',
        charge: '双枪快充 40 分钟（20% → 80%）',
        power: '490 马力 · 360 kW',
        load: '最大总重 49 吨',
        warranty: '三电质保 8 年 / 40 万公里',
        highlights: [
            '每公里电费约 1.2 元，比柴油车省 1 元以上',
            '购置税有减免，免机油三滤，年保养费省约 1.5 万元',
            '6×4 驱动，满载起步有劲，适合重载倒短',
        ],
        suitable: '单程 100 公里以内的倒短运输：港口、钢厂、电厂、砂石料场、物流园区。场站有 380V 电源就能建桩，晚上谷电充电最省。',
        coverFrom: '#0f7d68',
        coverTo: '#0a3d33',
    },
    {
        id: 'x8',
        model: 'X8',
        name: 'X8 纯电牵引车 长续航',
        category: '牵引车',
        tag: '干线长续航',
        sceneTag: '城际干线 · 单程 200–300 km',
        price: '46.8 万起',
        priceNote: '补贴后参考价，可选 600 kWh 大电量版本',
        range: '420–460 km',
        rangeValue: 440,
        battery: '600 kWh 磷酸铁锂',
        batteryShort: '600 kWh',
        powerShort: '490 马力',
        charge: '双枪快充 45 分钟（20% → 80%）',
        power: '490 马力 · 360 kW',
        load: '最大总重 49 吨',
        warranty: '三电质保 8 年 / 40 万公里',
        highlights: [
            '大电量长续航，一天一趟城际干线不用中途补电',
            '线路固定、沿途有快充站，运营成本更低',
            '驾驶室静音，长途司机疲劳感明显下降',
        ],
        suitable: '城际干线、固定线路运输，单程 200–300 公里，沿途或卸货点有快充条件。适合快递快运、制造业零部件、日用品干线。',
        coverFrom: '#146c7e',
        coverTo: '#0b2f3a',
    },
    {
        id: 'd5',
        model: 'D5',
        name: 'D5 纯电自卸车',
        category: '自卸车',
        tag: '工程重载',
        sceneTag: '工地 · 矿山 · 砂石场',
        price: '52.8 万起',
        priceNote: '补贴后参考价，上装可按工况定制',
        range: '200–230 km',
        rangeValue: 215,
        battery: '422 kWh 磷酸铁锂',
        batteryShort: '422 kWh',
        powerShort: '544 马力',
        charge: '双枪快充 50 分钟（20% → 80%）',
        power: '544 马力 · 400 kW',
        load: '最大总重 49 吨',
        warranty: '三电质保 8 年 / 40 万公里',
        highlights: [
            '8×4 驱动 + 大扭矩电机，重载爬坡不打怵',
            '大梁、悬架按工程工况加强，适应工地烂路',
            '无尾气、低噪音，夜间进城区工地不受限',
        ],
        suitable: '工地、矿山、砂石场、渣土清运等短驳重载场景，单程 50 公里以内，有场地可建充电桩。',
        coverFrom: '#a8612a',
        coverTo: '#5c3315',
    },
    {
        id: 't3',
        model: 'T3',
        name: 'T3 换电牵引车',
        category: '换电',
        tag: '3 分钟换电',
        sceneTag: '24 小时不停车 · 线路固定',
        price: '29.8 万起',
        priceNote: '车电分离价，电池按月租赁，不占购车预算',
        range: '260–300 km',
        rangeValue: 280,
        battery: '350 kWh 可换电池包',
        batteryShort: '350 kWh 可换',
        powerShort: '490 马力',
        charge: '换电 3–5 分钟，也支持双枪快充',
        power: '490 马力 · 360 kW',
        load: '最大总重 49 吨',
        warranty: '三电质保 8 年 / 40 万公里（租赁电池由运营方保障）',
        highlights: [
            '3–5 分钟换电，和加油一样快，人歇车不歇',
            '车电分离，购车门槛低，电池不用自己操心',
            '电池由换电站统一维护，不用怕衰减',
        ],
        suitable: '线路固定、需要 24 小时连续运营的场景：钢厂、港口、干线枢纽，附近有换电站或可合作建站。',
        coverFrom: '#3b4b8c',
        coverTo: '#1c2348',
    },
    {
        id: 'm4',
        model: 'M4',
        name: 'M4 增程混动牵引车',
        category: '增程',
        tag: '长途无忧',
        sceneTag: '长途干线 · 补能不确定',
        price: '39.8 万起',
        priceNote: '补贴后参考价，可油可电，无续航焦虑',
        range: '满电满油 1000 km+',
        rangeValue: 1000,
        battery: '120 kWh 电池 + 增程器',
        batteryShort: '120 kWh + 增程',
        powerShort: '544 马力',
        charge: '加油即走，也支持快充补电',
        power: '544 马力 · 400 kW',
        load: '最大总重 49 吨',
        warranty: '三电质保 8 年 / 40 万公里',
        highlights: [
            '市区短途用电，长途用增程，哪里有加油站都能跑',
            '综合能耗比同级别柴油车低 25% 左右',
            '不用等充电桩，换车零门槛',
        ],
        suitable: '长途干线、线路不固定、沿途补能还没准备好的车队，适合作为油转电的第一台新能源重卡。',
        coverFrom: '#3e4a48',
        coverTo: '#1c2423',
    },
];

const CATEGORIES = ['全部', '牵引车', '自卸车', '换电', '增程'];

function getTruckById(id) {
    for (let i = 0; i < TRUCKS.length; i += 1) {
        if (TRUCKS[i].id === id) {
            return TRUCKS[i];
        }
    }
    return null;
}

function filterTrucks(category) {
    if (!category || category === '全部') {
        return TRUCKS;
    }
    return TRUCKS.filter((item) => item.category === category);
}

async function fetchTrucks(category) {
    const query = category && category !== '全部'
        ? `?category=${encodeURIComponent(category)}`
        : '';
    return api.request(`/api/trucks${query}`);
}

async function fetchTruckById(id) {
    return api.request(`/api/trucks/${encodeURIComponent(id)}`);
}

async function fetchSettings() {
    return api.request('/api/settings');
}

module.exports = {
    BRAND,
    TRUCKS,
    CATEGORIES,
    getTruckById,
    filterTrucks,
    fetchTrucks,
    fetchTruckById,
    fetchSettings,
};
