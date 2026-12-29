const { BRAND, TRUCKS, fetchTrucks, fetchSettings } = require('../../utils/trucks');
const store = require('../../utils/store');

const REASONS = [
    {
        id: 'one',
        title: '一站式落地',
        desc: '选车、建桩、金融、上牌、售后，一个顾问跟到底',
    },
    {
        id: 'calc',
        title: '按您的线路算账',
        desc: '给出单公里电费、每年省多少、几年回本，不拍脑袋',
    },
    {
        id: 'local',
        title: '本地服务',
        desc: '顾问上门看线路、安排试驾，交付后随叫随到',
    },
];

const DEFAULT_SITE = {
    brand: BRAND,
    homepage: {
        hero: {
            titleLine1: '每一公里，',
            titleLine2: '都在为您省钱',
        },
        stats: [
            { value: '≈1.2 元', label: '每公里电费' },
            { value: '8 年', label: '三电质保' },
            { value: '40 分钟', label: '双枪快充' },
        ],
        calc: {
            title: '算一笔账',
            tag: '按年跑 10 万公里估算',
            amount: '12 万+',
            unit: '元 / 年',
            desc: '柴油重卡约 2.3 元/公里，纯电重卡约 1.2 元/公里，光能源费用一年就省这么多。',
        },
        reasons: REASONS,
    },
};

Page({
    data: {
        brand: BRAND,
        site: DEFAULT_SITE,
        reasons: REASONS,
        trucks: [],
        media: [],
    },

    onShow() {
        this.refresh();
    },

    async refresh() {
        try {
            const result = await Promise.all([
                fetchTrucks(),
                store.listMedia(),
                fetchSettings(),
            ]);
            this.setData({
                trucks: (result[0] || []).slice(0, 3),
                media: (result[1] || []).slice(0, 4).map((item) => Object.assign({}, item, {
                    filePath: item.fileUrl,
                    poster: item.posterUrl || '',
                })),
                brand: result[2].brand,
                site: result[2],
                reasons: result[2].homepage.reasons || REASONS,
            });
        } catch (error) {
            this.setData({
                trucks: TRUCKS.slice(0, 3),
                media: [],
                brand: BRAND,
                site: DEFAULT_SITE,
                reasons: REASONS,
            });
            if (!this.apiWarned) {
                this.apiWarned = true;
                wx.showToast({ title: '后端未连接，暂用内置车型', icon: 'none' });
            }
        }
    },

    goCatalog() {
        wx.switchTab({ url: '/pages/catalog/catalog' });
    },

    goAdvisor() {
        wx.switchTab({ url: '/pages/advisor/advisor' });
    },

    goLead() {
        wx.navigateTo({ url: '/pages/lead/lead?source=首页' });
    },

    goTruck(event) {
        const id = event.currentTarget.dataset.id;
        wx.navigateTo({ url: `/pages/truck/truck?id=${id}` });
    },

    askCalc() {
        store.setPendingAsk('比柴油车省多少钱');
        wx.switchTab({ url: '/pages/advisor/advisor' });
    },

    onTapMedia(event) {
        const index = event.currentTarget.dataset.index;
        const item = this.data.media[index];
        if (!item) {
            return;
        }
        if (item.type === 'video') {
            wx.previewMedia({
                sources: [{ url: item.filePath, type: 'video', poster: item.poster || '' }],
                current: 0,
            });
            return;
        }
        const urls = this.data.media.filter((m) => m.type === 'image').map((m) => m.filePath);
        wx.previewImage({ urls, current: item.filePath });
    },

    onShareAppMessage() {
        return {
            title: '新能源重卡怎么选？先算一笔账',
            path: '/pages/index/index',
        };
    },
});
