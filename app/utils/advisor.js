/**
 * 选车顾问的问答引擎（本地知识库版）。
 *
 * 输入用户问题，输出一段顾问式回答 + 可点的快捷追问 + 是否引导留资。
 * 以后接入云端大模型时，只需要把 reply() 换成模型请求，页面调用方式不变。
 */

const { TRUCKS, getTruckById } = require('./trucks');

const WELCOME_TEXT = '您好，我是绿途新能源重卡的 AI 选车顾问。\n可以问我：续航够不够、怎么补能、比柴油车省多少钱、哪款车适合您的线路。';
let activeTrucks = TRUCKS.slice();
let activeBrandName = '绿途新能源重卡';

const QUICK_TOPICS = ['续航能跑多远', '充电 / 换电方便吗', '比柴油车省多少钱', '推荐一款车', '购车多少钱', '质保怎么样'];

const LEAD_QUICK = '预约顾问回电';

function setCatalog(trucks, brandName) {
    if (Array.isArray(trucks) && trucks.length) {
        activeTrucks = trucks.slice();
    }
    if (brandName) {
        activeBrandName = String(brandName);
    }
}

function currentTruck(id) {
    for (let i = 0; i < activeTrucks.length; i += 1) {
        if (activeTrucks[i].id === id) {
            return activeTrucks[i];
        }
    }
    return getTruckById(id);
}

function welcomeText() {
    return `您好，我是${activeBrandName}的 AI 选车顾问。\n可以问我：续航够不够、怎么补能、比柴油车省多少钱、哪款车适合您的线路。`;
}

function moneyLine(id) {
    const t = currentTruck(id);
    if (!t) {
        return '对应车型';
    }
    return `${t.name}：${t.range}，${t.battery}，补贴后 ${t.price}`;
}

function findKm(text) {
    const match = /(\d{2,4})\s*(多)?\s*(公里|km)/i.exec(text);
    if (!match) {
        return 0;
    }
    return parseInt(match[1], 10);
}

/* ---------------- 动态回答 ---------------- */

function replyScene(text) {
    const has = (words) => words.some((w) => text.indexOf(w) !== -1);

    if (has(['自卸', '工地', '矿山', '渣土', '工程'])) {
        return {
            text:
                '工地、矿山重载，建议看 ' + moneyLine('d5') + '。\n· 8×4 驱动，544 马力，最大总重 49 吨\n· 双枪快充 50 分钟补到 80%\n场地能建桩的话，运营成本比柴油自卸低 40% 左右。您那边一天大概跑多少公里？',
            quickReplies: ['能省多少钱', '充电方便吗', LEAD_QUICK],
            needLead: true,
        };
    }

    if (has(['换电'])) {
        return {
            text:
                '线路固定、要 24 小时不停车的，看 ' + moneyLine('t3') + '。\n· 换电 3–5 分钟，和加油一样快\n· 车电分离，电池按月租，不用自己操心衰减\n前提是附近有换电站，或者有场地可以合作建站。您在哪个城市跑？',
            quickReplies: ['换电怎么收费', '能省多少钱', LEAD_QUICK],
            needLead: true,
        };
    }

    if (has(['港口', '钢厂', '码头', '电厂', '倒短', '物流园', '砂石料场'])) {
        return {
            text:
                '跑港口、钢厂这类倒短，首选 ' + moneyLine('x6') + '。\n· 双枪快充 40 分钟补到 80%\n· 每公里电费约 1.2 元，比柴油省 1 元以上\n场站有 380V 电就能装桩，晚上谷电充、白天跑。您那边单程大概多少公里？',
            quickReplies: ['能省多少钱', '充电方便吗', LEAD_QUICK],
            needLead: true,
        };
    }

    if (has(['干线', '长途', '城际', '高速', '快递'])) {
        return {
            text:
                '跑干线分两种情况：\n· 线路固定、沿途有快充 → ' + moneyLine('x8') + '\n· 线路不固定、补能没把握 → ' + moneyLine('m4') + '，满电满油 1000 km+\n您的线路单程多少公里、沿途能充电吗？',
            quickReplies: ['沿途没充电桩怎么办', '能省多少钱', LEAD_QUICK],
            needLead: true,
        };
    }

    return null;
}

function replyRoute(text) {
    const km = findKm(text);
    if (!km) {
        return null;
    }

    if (km <= 100) {
        return {
            text:
                `按单程 ${km} 公里算，属于典型倒短工况，推荐 ` + moneyLine('x6') + '。\n一天跑 4–6 趟，晚上在场站充电就够用，一年 10 万公里能比柴油车省 10 万元以上。',
            quickReplies: ['帮我算省多少钱', '充电方便吗', LEAD_QUICK],
            needLead: true,
        };
    }

    if (km <= 300) {
        return {
            text:
                `按单程 ${km} 公里算，推荐 ` + moneyLine('x8') + '，中途补一次电或到点补电都可以。\n如果不想等充电、或者线路经常变，可以看 ' + moneyLine('m4') + '。',
            quickReplies: ['能省多少钱', '充电方便吗', LEAD_QUICK],
            needLead: true,
        };
    }

    return {
        text:
            `单程 ${km} 公里属于长途干线，纯电中途需要补电，补能没把握的话更建议 ` + moneyLine('m4') + '。\n如果线路固定、沿途有快充站，X8 长续航（420–460 km）也能跑，运营成本会更低。',
        quickReplies: ['能省多少钱', '推荐一款车', LEAD_QUICK],
        needLead: true,
    };
}

/* ---------------- 规则表 ---------------- */

const RULES = [
    {
        id: 'price',
        keywords: ['多少钱', '价格', '报价', '底价', '售价', '便宜', '预算', '首付', '分期', '月供', '贷款', '金融', '落地', '优惠'],
        reply() {
            return {
                text:
                    '几款主力的补贴后参考价：\n· X6 纯电牵引车 32.8 万起\n· X8 长续航 46.8 万起\n· D5 纯电自卸 52.8 万起\n· T3 换电版 29.8 万起（车电分离，电池按月租）\n· M4 增程 39.8 万起\n首付最低 15% 起，可以走厂家金融。最终落地价和电池方案、当地政策有关，留个电话我让顾问给您出详细报价单。',
                quickReplies: ['首付最低多少', '有哪些补贴', LEAD_QUICK],
                needLead: true,
            };
        },
    },
    {
        id: 'cost',
        keywords: ['省多少钱', '省多少', '省钱', '成本', '电费', '油费', '划算', '回本', '算一笔', '算账', '每公里', '一公里', '费用', '省下来', '挣回来'],
        reply() {
            return {
                text:
                    '以 6×4 牵引车、一年跑 10 万公里为例：\n· 柴油重卡：约 2.3 元/公里 → 油费约 23 万元/年\n· 纯电重卡：约 1.2 元/公里 → 电费约 12 万元/年\n光能源费用一年就省 11 万元左右，再加上保养省下的 1.5 万元，一年约省 12 万。\n按 5 年算，省下的钱接近再买一台车。',
                quickReplies: ['购车多少钱', '质保怎么样', LEAD_QUICK],
                needLead: true,
            };
        },
    },
    {
        id: 'range',
        keywords: ['续航', '跑多远', '能跑多远', '里程', '跑多少公里', '电池多大', '电量', '多远', '够不够跑'],
        reply() {
            return {
                text:
                    '主力车型的真实续航（满载综合工况）：\n· X6 纯电：260–300 km（282 / 350 kWh）\n· X8 长续航：420–460 km（600 kWh）\n· D5 自卸：200–230 km（422 kWh）\n· T3 换电：260–300 km（350 kWh 可换）\n· M4 增程：满电满油 1000 km+\n实际续航受气温、载重、坡度影响，一般比标称低 15%–20%。您的线路单程大概多少公里？',
                quickReplies: ['充电 / 换电方便吗', '推荐一款车', LEAD_QUICK],
                needLead: true,
            };
        },
    },
    {
        id: 'charge',
        keywords: ['充电', '补能', '快充', '充电桩', '装桩', '换电', '加电', '多久充满', '充电时间', '家里能充', '充电站'],
        reply() {
            return {
                text:
                    '补能有三种方式，看您的场站条件：\n· 自建充电桩：晚上谷电约 0.4 元/度，最省；场站有 380V 电就能装\n· 公共快充：双枪快充，20% 到 80% 约 40–50 分钟\n· 换电：T3 换电版 3–5 分钟换一次电池，适合 24 小时不停车\n线路固定、一天跑两三百公里的，建议自建 2–4 台 160kW 双枪桩，晚上充电白天跑。',
                quickReplies: ['换电怎么用', '自建充电桩贵吗', LEAD_QUICK],
                needLead: true,
            };
        },
    },
    {
        id: 'policy',
        keywords: ['补贴', '购置税', '免税', '政策', '限行', '路权', '绿牌', '上牌', '国补', '通行证'],
        reply() {
            return {
                text:
                    '新能源重卡目前的政策主要有三块：\n· 购置税：新能源车仍有减免政策，具体以购车当年的税务口径为准\n· 路权：多数城市对新能源货车不限行，部分城市允许走公交专用道\n· 地方补贴：部分省市对新能源重卡有运营或置换补贴，各地标准不一样\n您主要在哪个城市运营？我让顾问把当地最新政策发您。',
                quickReplies: ['购车多少钱', LEAD_QUICK],
                needLead: true,
            };
        },
    },
    {
        id: 'warranty',
        keywords: ['质保', '售后', '维修', '保养', '衰减', '保修', '服务', '配件', '救援'],
        reply() {
            return {
                text:
                    '三电系统（电池、电机、电控）质保 8 年或 40 万公里，以先到者为准。\n纯电车型没有机油、三滤、火花塞，常规保养主要是齿轮油、刹车和轮胎检查，一年保养费大约是柴油车的三分之一。\n电池衰减到 80% 以下可以走质保检测。',
                quickReplies: ['能省多少钱', '充电 / 换电方便吗', LEAD_QUICK],
                needLead: true,
            };
        },
    },
    {
        id: 'compare',
        keywords: ['柴油车', '油车', '燃油', '对比', '区别', '相比', '哪个好', '哪个划算'],
        reply() {
            return {
                text:
                    '和柴油重卡比，纯电的优势：\n· 能耗：每公里 1.2 元左右，柴油要 2.2–2.6 元\n· 保养：没有机油、三滤、火花塞，一年省 1.5 万上下\n· 路权：不限行、安静、起步有劲\n要考虑的是补能：线路固定、能建桩的，纯电最划算；补能没把握的，可以先看 M4 增程过渡。',
                quickReplies: ['能省多少钱', '推荐一款车', LEAD_QUICK],
                needLead: true,
            };
        },
    },
    {
        id: 'recommend',
        keywords: ['推荐', '选哪款', '哪款', '选车', '买什么', '适合', '怎么选', '买哪', '哪一台', '什么车'],
        reply() {
            return {
                text:
                    '选车主要看三件事：单程多少公里、每天跑几趟、场站能不能充电。\n· 单程 100 公里内倒短 → X6\n· 城际 200–300 公里、线路固定 → X8 长续航\n· 工地矿山重载 → D5 自卸\n· 24 小时不停车、附近有换电站 → T3 换电\n· 长途不固定、补能没把握 → M4 增程\n您先说线路和单程公里数，我帮您缩小到 1–2 款。',
                quickReplies: ['我跑港口倒短', '我跑长途干线', '我跑工地矿山', LEAD_QUICK],
                needLead: true,
            };
        },
    },
    {
        id: 'scene',
        keywords: ['港口', '钢厂', '码头', '电厂', '倒短', '物流园', '干线', '长途', '城际', '高速', '快递', '工地', '矿山', '自卸', '渣土', '工程', '换电', '砂石', '拉煤', '煤炭'],
        reply(text) {
            return replyScene(text);
        },
    },
    {
        id: 'route',
        keywords: ['公里', 'km', '单程', '单趟', '一天跑', '每天跑', '一天跑几趟'],
        reply(text) {
            return replyRoute(text);
        },
    },
    {
        id: 'testdrive',
        keywords: ['试驾', '看车', '预约', '联系', '电话', '微信', '顾问', '回电', '找谁', '怎么买', '订车', '下单', '看车地址', '门店'],
        reply() {
            return {
                text: '好的，留下您的称呼和手机号，顾问会尽快联系您安排看车 / 试驾，也可以按您的线路出一版投入产出测算。',
                quickReplies: [LEAD_QUICK],
                needLead: true,
            };
        },
    },
    {
        id: 'hello',
        keywords: ['你好', '您好', '在吗', '你是谁', '你能做什么', 'hi', 'hello', '嗨', '哈喽', '介绍'],
        reply() {
            return {
                text: welcomeText(),
                quickReplies: QUICK_TOPICS.slice(0, 4),
                needLead: false,
            };
        },
    },
    {
        id: 'thanks',
        keywords: ['谢谢', '感谢', '好的', '明白', '知道了', '行', '可以'],
        reply() {
            return {
                text: '不客气。还有想问的随时说；需要一对一算账、约试驾，也可以直接留个电话。',
                quickReplies: ['推荐一款车', LEAD_QUICK],
                needLead: false,
            };
        },
    },
    {
        id: 'who',
        keywords: ['你们是谁', '公司', '厂家', '品牌', '在哪里', '地址', '门店在哪'],
        reply() {
            return {
                text: `我们是${activeBrandName}，专注纯电、换电、增程重卡，提供选车、建桩、金融、售后一站式方案。\n您是在看车，还是想先了解运营成本？`,
                quickReplies: ['推荐一款车', '比柴油车省多少钱', LEAD_QUICK],
                needLead: false,
            };
        },
    },
];

const FALLBACK = {
    text:
        '这个问题我记下了，不过资料库里暂时没有准确答案。\n可以换个问法，或者留个电话，让顾问一对一回复您。\n常见问题：续航 / 补能 / 省钱测算 / 价格 / 质保。',
    quickReplies: ['续航能跑多远', '充电 / 换电方便吗', '比柴油车省多少钱', LEAD_QUICK],
    needLead: true,
};

/* 问到具体车型时，直接介绍这款车 */
function replyTruck(text) {
    for (let i = 0; i < activeTrucks.length; i += 1) {
        const truck = activeTrucks[i];
        if (text.indexOf(truck.model.toLowerCase()) !== -1) {
            return {
                text:
                    `${truck.name}（${truck.tag}）\n` +
                    `· 续航：${truck.range}\n` +
                    `· 电池：${truck.battery}\n` +
                    `· 补能：${truck.charge}\n` +
                    `· 动力：${truck.power}，${truck.load}\n` +
                    `· 质保：${truck.warranty}\n` +
                    `补贴后 ${truck.price}，${truck.priceNote}。`,
                quickReplies: ['能省多少钱', '充电方便吗', LEAD_QUICK],
                needLead: true,
            };
        }
    }
    return null;
}

function normalize(text) {
    return String(text || '')
        .toLowerCase()
        .replace(/\s+/g, '');
}

function scoreRule(rule, text) {
    let score = 0;
    for (let i = 0; i < rule.keywords.length; i += 1) {
        const word = rule.keywords[i];
        if (text.indexOf(word) !== -1) {
            score += word.length;
        }
    }
    return score;
}

/**
 * 根据用户输入生成回答。
 * @param {string} input
 * @returns {{ text: string, quickReplies: string[], needLead: boolean }}
 */
function reply(input) {
    const text = normalize(input);

    if (!text) {
        return {
            text: '您想了解哪方面？可以直接点下面的问题，或者打字告诉我。',
            quickReplies: QUICK_TOPICS.slice(0, 4),
            needLead: false,
        };
    }

    let best = null;
    let bestScore = 0;

    const truckResult = replyTruck(text);
    if (truckResult) {
        return {
            text: truckResult.text,
            quickReplies: truckResult.quickReplies || [],
            needLead: !!truckResult.needLead,
        };
    }

    for (let i = 0; i < RULES.length; i += 1) {
        const rule = RULES[i];
        const score = scoreRule(rule, text);
        if (score > bestScore) {
            best = rule;
            bestScore = score;
        }
    }

    let result = null;
    if (best) {
        result = best.reply(text);
    }
    if (!result) {
        result = FALLBACK;
    }

    return {
        text: result.text,
        quickReplies: result.quickReplies || [],
        needLead: !!result.needLead,
    };
}

function welcomeMessage() {
    return {
        role: 'assistant',
        text: welcomeText(),
        quickReplies: QUICK_TOPICS.slice(0, 4),
        needLead: false,
    };
}

module.exports = {
    WELCOME_TEXT,
    QUICK_TOPICS,
    LEAD_QUICK,
    setCatalog,
    reply,
    welcomeMessage,
};
