const store = require('../../utils/store');
const media = require('../../utils/media');
const { formatShort } = require('../../utils/format');

Page({
    data: {
        items: [],
        uploading: false,
    },

    onShow() {
        this.refresh();
    },

    async refresh() {
        try {
            const allItems = await store.listMedia();
            const items = allItems.map((item) => Object.assign({}, item, {
                filePath: item.fileUrl,
                poster: item.posterUrl || '',
                timeText: formatShort(item.createdAt),
            }));
            this.setData({ items });
        } catch (error) {
            this.setData({ items: [] });
            wx.showToast({ title: error.message || '素材加载失败', icon: 'none' });
        }
    },

    async onChoose() {
        if (this.data.uploading) {
            return;
        }
        this.setData({ uploading: true });

        try {
            const result = await media.pickAndSave(9);
            if (!result.ok) {
                this.setData({ uploading: false });
                if (!result.cancelled) {
                    wx.showToast({ title: result.error || '选择素材失败', icon: 'none' });
                }
                return;
            }

            let saved = [];
            if (result.list.length > 0) {
                const stamp = formatShort(Date.now());
                const payload = result.list.map((item) => Object.assign({}, item, {
                    title: `${item.type === 'video' ? '实拍视频' : '实拍图片'} ${stamp}`,
                }));
                const added = await store.addMedia(payload);
                if (!added.ok) {
                    this.setData({ uploading: false });
                    saved = added.data || [];
                    this.refresh();
                    wx.showToast({
                        title: saved.length
                            ? `已上传 ${saved.length} 个，其余上传失败`
                            : (added.error || '上传失败，请重试'),
                        icon: 'none',
                    });
                    return;
                }
                saved = added.data;
            }

            this.setData({ uploading: false });
            this.refresh();

            if (!saved.length) {
                wx.showToast({ title: '文件太大已跳过：图片≤10MB，视频≤50MB', icon: 'none' });
                return;
            }

            if (result.skipped > 0) {
                wx.showToast({ title: `已上传 ${saved.length} 个，${result.skipped} 个过大已跳过`, icon: 'none' });
            } else {
                wx.showToast({ title: `已上传 ${saved.length} 个素材`, icon: 'success' });
            }
        } catch (error) {
            this.setData({ uploading: false });
            wx.showToast({ title: error.message || '上传失败，请稍后重试', icon: 'none' });
        }
    },

    onPreview(event) {
        const index = event.currentTarget.dataset.index;
        const item = this.data.items[index];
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
        const urls = this.data.items.filter((m) => m.type === 'image').map((m) => m.filePath);
        wx.previewImage({ urls, current: item.filePath });
    },

    onRemove(event) {
        const id = event.currentTarget.dataset.id;
        const target = this.data.items.filter((item) => item.id === id)[0];
        wx.showModal({
            title: '删除素材',
            content: '删除后首页将不再展示这个素材，确定删除吗？',
            confirmText: '删除',
            confirmColor: '#c0392b',
            success: async (res) => {
                if (!res.confirm) {
                    return;
                }
                const result = await store.removeMedia(id);
                if (!result.ok) {
                    wx.showToast({ title: result.error || '删除失败', icon: 'none' });
                    return;
                }
                if (target) {
                    media.removeFiles([target.localPath, target.localPoster]);
                }
                this.refresh();
                wx.showToast({ title: '已删除', icon: 'none' });
            },
        });
    },
});
