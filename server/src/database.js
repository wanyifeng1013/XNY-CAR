const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { BRAND, TRUCKS } = require('../../app/utils/trucks');

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS trucks (
    id TEXT PRIMARY KEY,
    model TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    tag TEXT NOT NULL,
    scene_tag TEXT NOT NULL,
    price TEXT NOT NULL,
    price_note TEXT NOT NULL,
    range_text TEXT NOT NULL,
    range_value INTEGER NOT NULL,
    battery TEXT NOT NULL,
    battery_short TEXT NOT NULL,
    power_short TEXT NOT NULL,
    charge TEXT NOT NULL,
    power TEXT NOT NULL,
    load_text TEXT NOT NULL,
    warranty TEXT NOT NULL,
    highlights TEXT NOT NULL,
    suitable TEXT NOT NULL,
    cover_from TEXT NOT NULL,
    cover_to TEXT NOT NULL,
    sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS leads (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    truck TEXT NOT NULL,
    need TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT '小程序',
    created_at INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'new',
    remark TEXT NOT NULL DEFAULT '',
    updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads(created_at DESC);

CREATE TABLE IF NOT EXISTS media (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL CHECK(type IN ('image', 'video')),
    file_url TEXT NOT NULL,
    poster_url TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL DEFAULT '',
    original_name TEXT NOT NULL DEFAULT '',
    mime_type TEXT NOT NULL DEFAULT '',
    size INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_media_created_at ON media(created_at DESC);

CREATE TABLE IF NOT EXISTS chat_messages (
    id TEXT PRIMARY KEY,
    client_id TEXT NOT NULL DEFAULT 'legacy',
    role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
    text TEXT NOT NULL,
    quick_replies TEXT NOT NULL DEFAULT '[]',
    need_lead INTEGER NOT NULL DEFAULT 0,
    ts INTEGER NOT NULL,
    sort_order INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_chat_sort_order ON chat_messages(sort_order ASC);

CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_sessions (
    token_hash TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at ON admin_sessions(expires_at);
`;

const DEFAULT_SITE_SETTINGS = {
    brand: Object.assign({}, BRAND),
    homepage: {
        hero: {
            titleLine1: '每一公里，',
            titleLine2: '都在为您省钱',
        },
        stats: [
            { value: '≈1.2 元', label: '每公里电费' },
            { value: '8 年', label: '三电质保' },
            { value: '40 分钟', label: '双枪快充' },
        ],
        calc: {
            title: '算一笔账',
            tag: '按年跑 10 万公里估算',
            amount: '12 万+',
            unit: '元 / 年',
            desc: '柴油重卡约 2.3 元/公里，纯电重卡约 1.2 元/公里，光能源费用一年就省这么多。',
        },
        reasons: [
            {
                id: 'one',
                title: '一站式落地',
                desc: '选车、建桩、金融、上牌、售后，一个顾问跟到底',
            },
            {
                id: 'calc',
                title: '按您的线路算账',
                desc: '给出单公里电费、每年省多少、几年回本，不拍脑袋',
            },
            {
                id: 'local',
                title: '本地服务',
                desc: '顾问上门看线路、安排试驾，交付后随叫随到',
            },
        ],
    },
};

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function toInteger(value) {
    return Number.isFinite(Number(value)) ? Math.trunc(Number(value)) : 0;
}

function parseJson(value, fallback) {
    try {
        const parsed = JSON.parse(value);
        return parsed === null || parsed === undefined ? fallback : parsed;
    } catch (_) {
        return fallback;
    }
}

function ensureColumn(db, table, column, definition) {
    const columns = db.prepare(`PRAGMA table_info(${table})`).all();
    if (!columns.some((item) => item.name === column)) {
        db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
}

function mapTruck(row) {
    if (!row) {
        return null;
    }
    const highlights = parseJson(row.highlights, []);
    return {
        id: row.id,
        model: row.model,
        name: row.name,
        category: row.category,
        tag: row.tag,
        sceneTag: row.scene_tag,
        price: row.price,
        priceNote: row.price_note,
        range: row.range_text,
        rangeValue: row.range_value,
        battery: row.battery,
        batteryShort: row.battery_short,
        powerShort: row.power_short,
        charge: row.charge,
        power: row.power,
        load: row.load_text,
        warranty: row.warranty,
        highlights: Array.isArray(highlights) ? highlights : [],
        suitable: row.suitable,
        coverFrom: row.cover_from,
        coverTo: row.cover_to,
        sortOrder: row.sort_order,
    };
}

function mapLead(row) {
    if (!row) {
        return null;
    }
    return {
        id: row.id,
        name: row.name,
        phone: row.phone,
        truck: row.truck,
        need: row.need,
        source: row.source,
        status: row.status || 'new',
        remark: row.remark || '',
        createdAt: row.created_at,
        updatedAt: row.updated_at || row.created_at,
    };
}

function mapMedia(row) {
    if (!row) {
        return null;
    }
    return {
        id: row.id,
        type: row.type,
        fileUrl: row.file_url,
        posterUrl: row.poster_url,
        title: row.title,
        originalName: row.original_name,
        mimeType: row.mime_type,
        size: row.size,
        createdAt: row.created_at,
    };
}

function mapMessage(row) {
    if (!row) {
        return null;
    }
    const quickReplies = parseJson(row.quick_replies, []);
    return {
        id: row.id,
        clientId: row.client_id || 'legacy',
        role: row.role,
        text: row.text,
        quickReplies: Array.isArray(quickReplies) ? quickReplies : [],
        needLead: !!row.need_lead,
        ts: row.ts,
    };
}

function openDatabase(options) {
    const settings = options || {};
    const dbPath = path.resolve(settings.dbPath || path.join(__dirname, '..', 'data', 'evt.sqlite'));
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });

    const db = new DatabaseSync(dbPath);
    db.exec(SCHEMA);

    // 为第一版数据库无损增加线索管理字段。
    ensureColumn(db, 'leads', 'status', "TEXT NOT NULL DEFAULT 'new'");
    ensureColumn(db, 'leads', 'remark', "TEXT NOT NULL DEFAULT ''");
    ensureColumn(db, 'leads', 'updated_at', 'INTEGER NOT NULL DEFAULT 0');
    ensureColumn(db, 'chat_messages', 'client_id', "TEXT NOT NULL DEFAULT 'legacy'");
    db.exec('CREATE INDEX IF NOT EXISTS idx_chat_client_sort ON chat_messages(client_id, sort_order ASC)');
    db.exec('UPDATE leads SET updated_at = created_at WHERE updated_at = 0');

    const statements = {
        insertTruck: db.prepare(`
            INSERT OR IGNORE INTO trucks (
                id, model, name, category, tag, scene_tag, price, price_note,
                range_text, range_value, battery, battery_short, power_short,
                charge, power, load_text, warranty, highlights, suitable,
                cover_from, cover_to, sort_order
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `),
        createTruck: db.prepare(`
            INSERT INTO trucks (
                id, model, name, category, tag, scene_tag, price, price_note,
                range_text, range_value, battery, battery_short, power_short,
                charge, power, load_text, warranty, highlights, suitable,
                cover_from, cover_to, sort_order
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `),
        updateTruck: db.prepare(`
            UPDATE trucks SET
                model = ?, name = ?, category = ?, tag = ?, scene_tag = ?,
                price = ?, price_note = ?, range_text = ?, range_value = ?,
                battery = ?, battery_short = ?, power_short = ?, charge = ?,
                power = ?, load_text = ?, warranty = ?, highlights = ?,
                suitable = ?, cover_from = ?, cover_to = ?, sort_order = ?
            WHERE id = ?
        `),
        deleteTruck: db.prepare('DELETE FROM trucks WHERE id = ?'),
        listTrucks: db.prepare('SELECT * FROM trucks ORDER BY sort_order ASC, id ASC'),
        getTruck: db.prepare('SELECT * FROM trucks WHERE id = ?'),
        insertLead: db.prepare(`
            INSERT INTO leads (
                id, name, phone, truck, need, source, created_at,
                status, remark, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `),
        listLeads: db.prepare('SELECT * FROM leads ORDER BY created_at DESC'),
        getLead: db.prepare('SELECT * FROM leads WHERE id = ?'),
        updateLead: db.prepare(`
            UPDATE leads SET status = ?, remark = ?, updated_at = ? WHERE id = ?
        `),
        deleteLead: db.prepare('DELETE FROM leads WHERE id = ?'),
        insertMedia: db.prepare(`
            INSERT INTO media (
                id, type, file_url, poster_url, title, original_name,
                mime_type, size, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `),
        listMedia: db.prepare('SELECT * FROM media ORDER BY created_at DESC'),
        getMedia: db.prepare('SELECT * FROM media WHERE id = ?'),
        setPoster: db.prepare('UPDATE media SET poster_url = ? WHERE id = ?'),
        deleteMedia: db.prepare('DELETE FROM media WHERE id = ?'),
        listChat: db.prepare('SELECT * FROM chat_messages ORDER BY client_id ASC, sort_order ASC'),
        listChatByClient: db.prepare('SELECT * FROM chat_messages WHERE client_id = ? ORDER BY sort_order ASC'),
        insertChat: db.prepare(`
            INSERT INTO chat_messages (id, client_id, role, text, quick_replies, need_lead, ts, sort_order)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `),
        deleteChat: db.prepare('DELETE FROM chat_messages'),
        deleteChatByClient: db.prepare('DELETE FROM chat_messages WHERE client_id = ?'),
        getSetting: db.prepare('SELECT value FROM site_settings WHERE key = ?'),
        insertSetting: db.prepare(`
            INSERT OR IGNORE INTO site_settings (key, value, updated_at)
            VALUES (?, ?, ?)
        `),
        saveSetting: db.prepare(`
            INSERT INTO site_settings (key, value, updated_at)
            VALUES (?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
        `),
        insertSession: db.prepare(`
            INSERT INTO admin_sessions (token_hash, username, created_at, expires_at)
            VALUES (?, ?, ?, ?)
        `),
        getSession: db.prepare(`
            SELECT * FROM admin_sessions WHERE token_hash = ? AND expires_at > ?
        `),
        deleteSession: db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?'),
        deleteExpiredSessions: db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?'),
    };

    const seedTrucks = db.prepare('SELECT COUNT(*) AS count FROM trucks').get();
    if (!seedTrucks || Number(seedTrucks.count) === 0) {
        db.exec('BEGIN');
        try {
            TRUCKS.forEach((truck, index) => {
                statements.insertTruck.run(
                    truck.id,
                    truck.model,
                    truck.name,
                    truck.category,
                    truck.tag,
                    truck.sceneTag,
                    truck.price,
                    truck.priceNote,
                    truck.range,
                    toInteger(truck.rangeValue),
                    truck.battery,
                    truck.batteryShort,
                    truck.powerShort,
                    truck.charge,
                    truck.power,
                    truck.load,
                    truck.warranty,
                    JSON.stringify(truck.highlights || []),
                    truck.suitable,
                    truck.coverFrom,
                    truck.coverTo,
                    index
                );
            });
            db.exec('COMMIT');
        } catch (error) {
            db.exec('ROLLBACK');
            db.close();
            throw error;
        }
    }

    statements.insertSetting.run('site_config', JSON.stringify(DEFAULT_SITE_SETTINGS), Date.now());

    function hashToken(token) {
        return crypto.createHash('sha256').update(String(token || '')).digest('hex');
    }

    function runTruckValues(truck, includeId) {
        const values = [
            truck.model,
            truck.name,
            truck.category,
            truck.tag,
            truck.sceneTag,
            truck.price,
            truck.priceNote,
            truck.range,
            toInteger(truck.rangeValue),
            truck.battery,
            truck.batteryShort,
            truck.powerShort,
            truck.charge,
            truck.power,
            truck.load,
            truck.warranty,
            JSON.stringify(Array.isArray(truck.highlights) ? truck.highlights : []),
            truck.suitable,
            truck.coverFrom,
            truck.coverTo,
            toInteger(truck.sortOrder),
        ];
        return includeId ? [truck.id].concat(values) : values;
    }

    return {
        path: dbPath,

        listTrucks(category) {
            const rows = statements.listTrucks.all().map(mapTruck);
            if (!category || category === '全部') {
                return rows;
            }
            return rows.filter((item) => item.category === category);
        },

        getTruck(id) {
            return mapTruck(statements.getTruck.get(String(id || '')));
        },

        createTruck(input) {
            statements.createTruck.run(...runTruckValues(input, true));
            return this.getTruck(input.id);
        },

        updateTruck(id, input) {
            const result = statements.updateTruck.run(...runTruckValues(input, false), String(id));
            return Number(result.changes) > 0 ? this.getTruck(id) : null;
        },

        removeTruck(id) {
            return Number(statements.deleteTruck.run(String(id || '')).changes) > 0;
        },

        listLeads() {
            return statements.listLeads.all().map(mapLead);
        },

        getLead(id) {
            return mapLead(statements.getLead.get(String(id || '')));
        },

        addLead(input) {
            const lead = {
                id: `l_${crypto.randomUUID()}`,
                name: String(input.name || '').trim(),
                phone: String(input.phone || '').trim(),
                truck: String(input.truck || '').trim() || '暂未确定',
                need: String(input.need || '').trim().slice(0, 200),
                source: String(input.source || '小程序').trim().slice(0, 50) || '小程序',
                status: 'new',
                remark: '',
                createdAt: Date.now(),
                updatedAt: Date.now(),
            };
            statements.insertLead.run(
                lead.id,
                lead.name,
                lead.phone,
                lead.truck,
                lead.need,
                lead.source,
                lead.createdAt,
                lead.status,
                lead.remark,
                lead.updatedAt
            );
            return lead;
        },

        updateLead(id, input) {
            const existing = this.getLead(id);
            if (!existing) {
                return null;
            }
            statements.updateLead.run(
                String(input.status || existing.status),
                String(input.remark === undefined ? existing.remark : input.remark).slice(0, 500),
                Date.now(),
                existing.id
            );
            return this.getLead(existing.id);
        },

        removeLead(id) {
            return Number(statements.deleteLead.run(String(id || '')).changes) > 0;
        },

        listMedia() {
            return statements.listMedia.all().map(mapMedia);
        },

        getMedia(id) {
            return mapMedia(statements.getMedia.get(String(id || '')));
        },

        addMedia(input) {
            const media = {
                id: `m_${crypto.randomUUID()}`,
                type: input.type === 'video' ? 'video' : 'image',
                fileUrl: String(input.fileUrl || ''),
                posterUrl: String(input.posterUrl || ''),
                title: String(input.title || '').trim().slice(0, 80),
                originalName: String(input.originalName || '').trim().slice(0, 180),
                mimeType: String(input.mimeType || '').trim().slice(0, 80),
                size: toInteger(input.size),
                createdAt: Date.now(),
            };
            statements.insertMedia.run(
                media.id,
                media.type,
                media.fileUrl,
                media.posterUrl,
                media.title,
                media.originalName,
                media.mimeType,
                media.size,
                media.createdAt
            );
            return media;
        },

        setMediaPoster(id, posterUrl) {
            const result = statements.setPoster.run(String(posterUrl || ''), String(id || ''));
            return Number(result.changes) > 0 ? this.getMedia(id) : null;
        },

        removeMedia(id) {
            const existing = this.getMedia(id);
            if (!existing) {
                return null;
            }
            statements.deleteMedia.run(existing.id);
            return existing;
        },

        listChat(clientId) {
            const rows = clientId
                ? statements.listChatByClient.all(String(clientId))
                : statements.listChat.all();
            return rows.map(mapMessage);
        },

        replaceChat(input, clientId) {
            const safe = (Array.isArray(input) ? input : []).slice(-60);
            const scopeClientId = clientId ? String(clientId) : '';
            db.exec('BEGIN');
            try {
                if (scopeClientId) {
                    statements.deleteChatByClient.run(scopeClientId);
                } else {
                    statements.deleteChat.run();
                }
                safe.forEach((message, index) => {
                    statements.insertChat.run(
                        String(message.id || crypto.randomUUID()),
                        scopeClientId || String(message.clientId || 'legacy'),
                        message.role === 'user' ? 'user' : 'assistant',
                        String(message.text || ''),
                        JSON.stringify(Array.isArray(message.quickReplies) ? message.quickReplies : []),
                        message.needLead ? 1 : 0,
                        toInteger(message.ts) || Date.now(),
                        index
                    );
                });
                db.exec('COMMIT');
            } catch (error) {
                db.exec('ROLLBACK');
                throw error;
            }
            return this.listChat(scopeClientId || undefined);
        },

        getSettings() {
            const row = statements.getSetting.get('site_config');
            const parsed = row ? parseJson(row.value, null) : null;
            return parsed || clone(DEFAULT_SITE_SETTINGS);
        },

        saveSettings(input) {
            const settingsValue = clone(input);
            statements.saveSetting.run('site_config', JSON.stringify(settingsValue), Date.now());
            return settingsValue;
        },

        createAdminSession(username, ttlMs) {
            const now = Date.now();
            const expiresAt = now + (ttlMs || 24 * 60 * 60 * 1000);
            const token = crypto.randomBytes(32).toString('hex');
            statements.deleteExpiredSessions.run(now);
            statements.insertSession.run(hashToken(token), String(username), now, expiresAt);
            return { token, username: String(username), createdAt: now, expiresAt };
        },

        getAdminSession(token) {
            if (!token) {
                return null;
            }
            return statements.getSession.get(hashToken(token), Date.now()) || null;
        },

        deleteAdminSession(token) {
            if (token) {
                statements.deleteSession.run(hashToken(token));
            }
        },

        leadStatusCounts() {
            const result = { new: 0, contacted: 0, following: 0, won: 0, lost: 0 };
            const rows = db.prepare('SELECT status, COUNT(*) AS count FROM leads GROUP BY status').all();
            rows.forEach((row) => {
                result[row.status] = Number(row.count);
            });
            return result;
        },

        stats() {
            return {
                trucks: Number(db.prepare('SELECT COUNT(*) AS count FROM trucks').get().count),
                leads: Number(db.prepare('SELECT COUNT(*) AS count FROM leads').get().count),
                media: Number(db.prepare('SELECT COUNT(*) AS count FROM media').get().count),
                chatMessages: Number(db.prepare('SELECT COUNT(*) AS count FROM chat_messages').get().count),
            };
        },

        close() {
            db.close();
        },
    };
}

module.exports = {
    openDatabase,
    DEFAULT_SITE_SETTINGS,
};
