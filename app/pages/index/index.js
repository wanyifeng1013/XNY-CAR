const { BRAND, TRUCKS } = require('../../utils/trucks');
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

Page({
    data: {
        brand: BRAND,
        reasons: REASONS,
        trucks: [],
        media: [],
    },

    onShow() {
        const allMedia = store.listMedia();
        this.setData({
            trucks: TRUCKS.slice(0, 3),
            media: allMedia.slice(0, 4),
        });
    },

    goCatalog() {
        wx.switchTab({ url: '/pages/catalog/catalog' });
    },

    goAdvisor() {
        wx.switchTab({ url: '/pages/advisor/advisor' });
    },

    goUpload() {
        wx.navigateTo({ url: '/pages/upload/upload' });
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
