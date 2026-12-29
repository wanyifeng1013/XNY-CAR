const advisor = require('../../utils/advisor');
const store = require('../../utils/store');
const { fetchTrucks, fetchSettings } = require('../../utils/trucks');

let seq = 0;

function nextId() {
    seq += 1;
    return `m${Date.now().toString(36)}${seq}`;
}

function buildWelcome() {
    const base = advisor.welcomeMessage();
    return {
        id: nextId(),
        role: 'assistant',
        text: base.text,
        quickReplies: base.quickReplies || [],
        needLead: !!base.needLead,
        ts: Date.now(),
    };
}

Page({
    data: {
        messages: [],
        inputValue: '',
        typing: false,
        scrollIntoId: '',
        quickTopics: advisor.QUICK_TOPICS,
    },

    async onLoad() {
        let chatError = null;
        const loaded = await Promise.all([
            store.loadChat().catch((error) => {
                chatError = error;
                return [];
            }),
            fetchTrucks().catch(() => null),
            fetchSettings().catch(() => null),
        ]);
        if (loaded[1] && loaded[2]) {
            advisor.setCatalog(loaded[1], loaded[2].brand.name);
        }
        if (chatError) {
            wx.showToast({ title: chatError.message || '聊天记录加载失败', icon: 'none' });
        }
        let messages = loaded[0];
        if (!messages.length) {
            messages = [buildWelcome()];
            store.saveChat(messages).catch(() => {});
        }
        this.setData({ messages }, () => this.scrollToBottom());
    },

    onShow() {
        const pending = store.takePendingAsk();
        if (pending) {
            setTimeout(() => this.send(pending), 260);
        }
    },

    scrollToBottom() {
        const messages = this.data.messages;
        let target = 'typing-bubble';
        if (!this.data.typing && messages.length > 0) {
            target = messages[messages.length - 1].id;
        }
        this.setData({ scrollIntoId: target });
    },

    onInput(event) {
        this.setData({ inputValue: event.detail.value });
    },

    onSend() {
        this.send(this.data.inputValue);
    },

    onQuickTap(event) {
        this.send(event.currentTarget.dataset.text);
    },

    goLead() {
        wx.navigateTo({ url: `/pages/lead/lead?source=${encodeURIComponent('AI顾问')}` });
    },

    send(rawText) {
        const text = String(rawText || '').trim();
        if (!text || this.data.typing) {
            return;
        }

        const userMessage = {
            id: nextId(),
            role: 'user',
            text,
            quickReplies: [],
            needLead: false,
            ts: Date.now(),
        };

        const messages = this.data.messages.concat(userMessage);
        this.setData({ messages, inputValue: '', typing: true }, () => this.scrollToBottom());

        const current = messages;

        setTimeout(async () => {
            const result = advisor.reply(text);
            const replyMessage = {
                id: nextId(),
                role: 'assistant',
                text: result.text,
                quickReplies: result.quickReplies || [],
                needLead: !!result.needLead,
                ts: Date.now(),
            };
            const next = current.concat(replyMessage);
            this.setData({ messages: next, typing: false }, () => this.scrollToBottom());
            try {
                await store.saveChat(next);
            } catch (error) {
                wx.showToast({ title: error.message || '聊天记录保存失败', icon: 'none' });
            }
        }, 520);
    },

    onClear() {
        wx.showModal({
            title: '清空对话',
            content: '清空后顾问会重新和您打招呼，确定清空吗？',
            confirmText: '清空',
            confirmColor: '#0e7c66',
            success: async (res) => {
                if (!res.confirm) {
                    return;
                }
                const messages = [buildWelcome()];
                try {
                    await store.saveChat(messages);
                } catch (error) {
                    wx.showToast({ title: error.message || '清空失败，请稍后重试', icon: 'none' });
                    return;
                }
                this.setData({ messages, typing: false }, () => this.scrollToBottom());
            },
        });
    },

    onShareAppMessage() {
        return {
            title: '新能源重卡选车顾问，在线帮您算账',
            path: '/pages/index/index',
        };
    },
});
