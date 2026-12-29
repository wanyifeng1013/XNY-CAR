const store = require('../../utils/store');
const { formatShort } = require('../../utils/format');

Page({
    data: {
        leads: [],
        total: 0,
    },

    onShow() {
        this.refresh();
    },

    async refresh() {
        try {
            const allLeads = await store.listLeads();
            const leads = allLeads.map((item) => Object.assign({}, item, {
                timeText: formatShort(item.createdAt),
            }));
            this.setData({ leads, total: leads.length });
        } catch (error) {
            wx.showToast({ title: error.message || '线索加载失败', icon: 'none' });
        }
    },

    onCopyPhone(event) {
        const phone = event.currentTarget.dataset.phone;
        wx.setClipboardData({
            data: String(phone || ''),
            success: () => wx.showToast({ title: '电话已复制', icon: 'none' }),
        });
    },

    onRemove(event) {
        const id = event.currentTarget.dataset.id;
        wx.showModal({
            title: '删除线索',
            content: '删除后不可恢复，确定删除这条线索吗？',
            confirmText: '删除',
            confirmColor: '#c0392b',
            success: async (res) => {
                if (!res.confirm) {
                    return;
                }
                const result = await store.removeLead(id);
                if (!result.ok) {
                    wx.showToast({ title: result.error || '删除失败', icon: 'none' });
                    return;
                }
                this.refresh();
                wx.showToast({ title: '已删除', icon: 'none' });
            },
        });
    },

    goHome() {
        wx.switchTab({ url: '/pages/index/index' });
    },
});
