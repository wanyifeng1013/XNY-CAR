const { BRAND, TRUCKS, fetchTrucks, fetchSettings } = require('../../utils/trucks');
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

    async refresh() {
        try {
            const result = await Promise.all([
                store.listLeads(),
                store.listMedia(),
                fetchTrucks(),
                fetchSettings(),
            ]);
            this.setData({
                leadCount: result[0].length,
                mediaCount: result[1].length,
                truckCount: result[2].length,
                brand: result[3].brand,
            });
        } catch (error) {
            wx.showToast({ title: error.message || '统计加载失败', icon: 'none' });
        }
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
