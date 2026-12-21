const advisor = require('../../utils/advisor');
const store = require('../../utils/store');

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

    onLoad() {
        let messages = store.loadChat();
        if (!messages.length) {
            messages = [buildWelcome()];
            store.saveChat(messages);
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

        setTimeout(() => {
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
            store.saveChat(next);
            this.setData({ messages: next, typing: false }, () => this.scrollToBottom());
        }, 520);
    },

    onClear() {
        wx.showModal({
            title: '清空对话',
            content: '清空后顾问会重新和您打招呼，确定清空吗？',
            confirmText: '清空',
            confirmColor: '#0e7c66',
            success: (res) => {
                if (!res.confirm) {
                    return;
                }
                const messages = [buildWelcome()];
                store.saveChat(messages);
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
