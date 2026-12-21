const { CATEGORIES, TRUCKS, filterTrucks } = require('../../utils/trucks');

Page({
    data: {
        categories: CATEGORIES,
        active: '全部',
        trucks: [],
        total: TRUCKS.length,
    },

    onLoad() {
        this.setData({ trucks: filterTrucks('全部') });
    },

    onPickCategory(event) {
        const name = event.currentTarget.dataset.name;
        this.setData({
            active: name,
            trucks: filterTrucks(name),
        });
    },

    goTruck(event) {
        const id = event.currentTarget.dataset.id;
        wx.navigateTo({ url: `/pages/truck/truck?id=${id}` });
    },

    goAdvisor() {
        wx.switchTab({ url: '/pages/advisor/advisor' });
    },

    onShareAppMessage() {
        return {
            title: '新能源重卡车型大全：纯电 / 换电 / 增程',
            path: '/pages/catalog/catalog',
        };
    },
});
