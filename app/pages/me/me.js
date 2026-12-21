const { BRAND, TRUCKS } = require('../../utils/trucks');
const store = require('../../utils/store');

Page({
    data: {
        brand: BRAND,
        leadCount: 0,
        mediaCount: 0,
        truckCount: TRUCKS.length,
    },

    onShow() {
        this.refresh();
    },

    refresh() {
        this.setData({
            leadCount: store.listLeads().length,
            mediaCount: store.listMedia().length,
        });
    },

    goUpload() {
        wx.navigateTo({ url: '/pages/upload/upload' });
    },

    goLeads() {
        wx.navigateTo({ url: '/pages/leads/leads' });
    },

    goCatalog() {
        wx.switchTab({ url: '/pages/catalog/catalog' });
    },

    goAdvisor() {
        wx.switchTab({ url: '/pages/advisor/advisor' });
    },

    onShareAppMessage() {
        return {
            title: '新能源重卡获客工作台',
            path: '/pages/index/index',
        };
    },
});
