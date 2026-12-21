/**
 * 本机数据层：客户线索、实拍素材、顾问聊天记录。
 *
 * 所有页面只调用这里的方法，不直接碰 wx.getStorageSync。
 * 以后接入云端时，只需在这一层替换实现，页面代码不用动。
 */

const LEADS_KEY = 'evt_leads_v1';
const MEDIA_KEY = 'evt_media_v1';
const CHAT_KEY = 'evt_chat_v1';
const PENDING_ASK_KEY = 'evt_pending_ask_v1';

const MAX_CHAT = 60;
const PHONE_RE = /^1[3-9]\d{9}$/;

function read(key, fallback) {
    try {
        const value = wx.getStorageSync(key);
        if (value === '' || value === null || value === undefined) {
            return fallback;
        }
        return value;
    } catch (e) {
        return fallback;
    }
}

function write(key, value) {
    try {
        wx.setStorageSync(key, value);
        return true;
    } catch (e) {
        return false;
    }
}

function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/* ---------------- 客户线索 ---------------- */

function listLeads() {
    const list = read(LEADS_KEY, []);
    return Array.isArray(list) ? list : [];
}

function addLead(input) {
    const data = input || {};
    const name = String(data.name || '').trim();
    const phone = String(data.phone || '').trim();
    const need = String(data.need || '').trim().slice(0, 200);

    if (!name) {
        return { ok: false, error: '请填写您的称呼' };
    }
    if (name.length > 20) {
        return { ok: false, error: '称呼请控制在 20 个字以内' };
    }
    if (!PHONE_RE.test(phone)) {
        return { ok: false, error: '请填写正确的 11 位手机号' };
    }

    const lead = {
        id: uid('l'),
        name,
        phone,
        truck: String(data.truck || '').trim() || '暂未确定',
        need,
        source: String(data.source || '小程序').trim(),
        createdAt: Date.now(),
    };

    const next = [lead].concat(listLeads());
    if (!write(LEADS_KEY, next)) {
        return { ok: false, error: '保存失败，请检查手机存储空间后重试' };
    }
    return { ok: true, data: lead };
}

function removeLead(id) {
    const next = listLeads().filter((item) => item.id !== id);
    if (!write(LEADS_KEY, next)) {
        return { ok: false, error: '删除失败，请重试' };
    }
    return { ok: true };
}

/* ---------------- 实拍素材 ---------------- */

function listMedia() {
    const list = read(MEDIA_KEY, []);
    return Array.isArray(list) ? list : [];
}

function addMedia(items) {
    const incoming = (items || []).map((item) => ({
        id: uid('m'),
        type: item.type === 'video' ? 'video' : 'image',
        filePath: item.filePath,
        poster: item.poster || '',
        persisted: item.persisted !== false,
        title: item.title || '',
        createdAt: Date.now(),
    }));

    if (!incoming.length) {
        return { ok: false, error: '没有可保存的素材' };
    }

    const next = incoming.concat(listMedia());
    if (!write(MEDIA_KEY, next)) {
        return { ok: false, error: '保存失败，请检查手机存储空间后重试' };
    }
    return { ok: true, data: incoming };
}

function removeMedia(id) {
    const next = listMedia().filter((item) => item.id !== id);
    if (!write(MEDIA_KEY, next)) {
        return { ok: false, error: '删除失败，请重试' };
    }
    return { ok: true };
}

/* ---------------- 顾问聊天记录 ---------------- */

function loadChat() {
    const list = read(CHAT_KEY, []);
    return Array.isArray(list) ? list : [];
}

function saveChat(list) {
    const safe = (list || []).slice(-MAX_CHAT);
    write(CHAT_KEY, safe);
    return safe;
}

function clearChat() {
    write(CHAT_KEY, []);
}

/* ---------------- 跨页面传话 ---------------- */

function setPendingAsk(text) {
    write(PENDING_ASK_KEY, String(text || ''));
}

function takePendingAsk() {
    const text = read(PENDING_ASK_KEY, '');
    if (text) {
        write(PENDING_ASK_KEY, '');
    }
    return String(text || '');
}

module.exports = {
    listLeads,
    addLead,
    removeLead,
    listMedia,
    addMedia,
    removeMedia,
    loadChat,
    saveChat,
    clearChat,
    setPendingAsk,
    takePendingAsk,
};
