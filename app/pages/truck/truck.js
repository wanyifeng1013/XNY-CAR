const { getTruckById } = require('../../utils/trucks');
const store = require('../../utils/store');

Page({
    data: {
        truck: null,
        specs: [],
        notFound: false,
    },

    onLoad(query) {
        const truck = getTruckById(query && query.id);
        if (!truck) {
            this.setData({ notFound: true });
            return;
        }
        this.setData({
            truck,
            specs: [
                { label: '续航', value: truck.range },
                { label: '电池', value: truck.battery },
                { label: '补能', value: truck.charge },
                { label: '动力', value: truck.power },
                { label: '载重', value: truck.load },
                { label: '质保', value: truck.warranty },
            ],
        });
        wx.setNavigationBarTitle({ title: truck.name });
    },

    goLead() {
        const truck = this.data.truck;
        if (!truck) {
            return;
        }
        wx.navigateTo({
            url: `/pages/lead/lead?truck=${encodeURIComponent(truck.name)}&source=${encodeURIComponent('车型详情')}`,
        });
    },

    askAdvisor() {
        const truck = this.data.truck;
        if (!truck) {
            return;
        }
        store.setPendingAsk(`${truck.name} 怎么样`);
        wx.switchTab({ url: '/pages/advisor/advisor' });
    },

    goCatalog() {
        wx.switchTab({ url: '/pages/catalog/catalog' });
    },

    onShareAppMessage() {
        const truck = this.data.truck;
        return {
            title: truck ? `${truck.name} · ${truck.tag}，${truck.price}` : '新能源重卡车型',
            path: truck ? `/pages/truck/truck?id=${truck.id}` : '/pages/catalog/catalog',
        };
    },
});
