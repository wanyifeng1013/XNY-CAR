/**
 * 服务端数据访问层。
 * 页面不直接拼接接口地址；客户只提交留资、读取公开素材及读写自己的顾问会话。
 */

const api = require('./api');

const PENDING_ASK_KEY = 'evt_pending_ask_v1';
const CLIENT_ID_KEY = 'evt_client_id_v1';
const PHONE_RE = /^1[3-9]\d{9}$/;

function localSet(key, value) {
    try {
        wx.setStorageSync(key, value);
        return true;
    } catch (_) {
        return false;
    }
}

function localGet(key, fallback) {
    try {
        const value = wx.getStorageSync(key);
        return value === '' || value === null || value === undefined ? fallback : value;
    } catch (_) {
        return fallback;
    }
}

function errorMessage(error, fallback) {
    return (error && error.message) || fallback || '操作失败，请稍后重试';
}

function clientId() {
    let id = localGet(CLIENT_ID_KEY, '');
    if (!id) {
        id = `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
        localSet(CLIENT_ID_KEY, id);
    }
    return String(id);
}

function customerHeaders() {
    return { 'X-Client-Id': clientId() };
}

/* ---------------- 客户线索 ---------------- */

async function addLead(input) {
    const data = input || {};
    const name = String(data.name || '').trim();
    const phone = String(data.phone || '').trim();

    if (!name) {
        return { ok: false, error: '请填写您的称呼' };
    }
    if (name.length > 20) {
        return { ok: false, error: '称呼请控制在 20 个字以内' };
    }
    if (!PHONE_RE.test(phone)) {
        return { ok: false, error: '请填写正确的 11 位手机号' };
    }

    try {
        const lead = await api.request('/api/leads', {
            method: 'POST',
            data: {
                name,
                phone,
                truck: String(data.truck || '').trim() || '暂未确定',
                need: String(data.need || '').trim().slice(0, 200),
                source: String(data.source || '小程序').trim(),
            },
        });
        return { ok: true, data: lead };
    } catch (error) {
        return { ok: false, error: errorMessage(error, '提交失败，请稍后重试') };
    }
}

/* ---------------- 实拍素材 ---------------- */

function listMedia() {
    return api.request('/api/media');
}

/* ---------------- 顾问聊天记录 ---------------- */

function loadChat() {
    return api.request('/api/chat', { headers: customerHeaders() });
}

function saveChat(list) {
    return api.request('/api/chat', {
        method: 'PUT',
        data: { messages: Array.isArray(list) ? list.slice(-60) : [] },
        headers: customerHeaders(),
    });
}

function clearChat() {
    return saveChat([]);
}

/* ---------------- 跨页面传话 ---------------- */

function setPendingAsk(text) {
    localSet(PENDING_ASK_KEY, String(text || ''));
}

function takePendingAsk() {
    const text = localGet(PENDING_ASK_KEY, '');
    if (text) {
        localSet(PENDING_ASK_KEY, '');
    }
    return String(text || '');
}

module.exports = {
    addLead,
    listMedia,
    loadChat,
    saveChat,
    clearChat,
    setPendingAsk,
    takePendingAsk,
};
