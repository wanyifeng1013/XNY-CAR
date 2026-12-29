const { BRAND, TRUCKS, fetchTrucks, fetchSettings } = require('../../utils/trucks');
const store = require('../../utils/store');

const PHONE_RE = /^1[3-9]\d{9}$/;

Page({
    data: {
        brand: BRAND,
        truckNames: ['暂未确定'].concat(TRUCKS.map((item) => item.name)),
        truckIndex: 0,
        name: '',
        phone: '',
        need: '',
        source: '小程序',
        error: '',
        errorField: '',
        submitting: false,
        submitted: false,
        submittedName: '',
    },

    async onLoad(query) {
        let trucks = TRUCKS;
        let brand = BRAND;
        try {
            const loaded = await Promise.all([fetchTrucks(), fetchSettings()]);
            trucks = loaded[0];
            brand = loaded[1].brand;
        } catch (_) {
            // 表单仍可用；提交时会明确提示后端未连接。
        }
        const truckNames = ['暂未确定'].concat(trucks.map((item) => item.name));
        const patch = {};
        patch.brand = brand;
        patch.truckNames = truckNames;
        if (query && query.source) {
            patch.source = decodeURIComponent(query.source);
        }
        if (query && query.truck) {
            const truckName = decodeURIComponent(query.truck);
            const index = truckNames.indexOf(truckName);
            if (index >= 0) {
                patch.truckIndex = index;
            }
        }
        this.setData(patch);
    },

    onName(event) {
        this.setData({ name: event.detail.value, error: '', errorField: '' });
    },

    onPhone(event) {
        this.setData({ phone: event.detail.value, error: '', errorField: '' });
    },

    onNeed(event) {
        this.setData({ need: event.detail.value });
    },

    onTruckChange(event) {
        this.setData({ truckIndex: Number(event.detail.value) });
    },

    async submit() {
        if (this.data.submitting) {
            return;
        }
        const name = String(this.data.name || '').trim();
        const phone = String(this.data.phone || '').trim();

        if (!name) {
            this.setData({ error: '请填写您的称呼，方便顾问称呼您', errorField: 'name' });
            return;
        }
        if (!PHONE_RE.test(phone)) {
            this.setData({ error: '手机号格式不对，请填写 11 位手机号', errorField: 'phone' });
            return;
        }

        this.setData({ submitting: true, error: '', errorField: '' });

        const result = await store.addLead({
            name,
            phone,
            need: this.data.need,
            truck: this.data.truckNames[this.data.truckIndex],
            source: this.data.source,
        });

        if (!result.ok) {
            this.setData({ submitting: false, error: result.error || '提交失败，请稍后重试' });
            return;
        }

        this.setData({
            submitting: false,
            submitted: true,
            submittedName: name,
        });
        wx.showToast({ title: '提交成功', icon: 'success' });
    },

    goAdvisor() {
        wx.switchTab({ url: '/pages/advisor/advisor' });
    },

    backHome() {
        wx.switchTab({ url: '/pages/index/index' });
    },

    goLeads() {
        wx.redirectTo({ url: '/pages/leads/leads' });
    },
});
