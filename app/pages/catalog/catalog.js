const { CATEGORIES, TRUCKS, fetchTrucks } = require('../../utils/trucks');

Page({
    data: {
        categories: CATEGORIES,
        active: '全部',
        trucks: [],
        allTrucks: TRUCKS,
        total: TRUCKS.length,
    },

    onLoad() {
        this.refresh();
    },

    async refresh() {
        try {
            const allTrucks = await fetchTrucks();
            const categories = ['全部'].concat(
                allTrucks.map((item) => item.category).filter((item, index, list) => list.indexOf(item) === index)
            );
            this.setData({
                allTrucks,
                trucks: allTrucks,
                categories,
                total: allTrucks.length,
            });
        } catch (error) {
            this.setData({
                allTrucks: TRUCKS,
                trucks: TRUCKS,
                total: TRUCKS.length,
            });
            wx.showToast({ title: '后端未连接，暂用内置车型', icon: 'none' });
        }
    },

    onPickCategory(event) {
        const name = event.currentTarget.dataset.name;
        const allTrucks = this.data.allTrucks || [];
        this.setData({
            active: name,
            trucks: name === '全部'
                ? allTrucks
                : allTrucks.filter((item) => item.category === name),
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
