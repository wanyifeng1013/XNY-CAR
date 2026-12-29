const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { openDatabase } = require('./database');

const JSON_LIMIT = 1024 * 1024;
const FILE_LIMITS = {
    image: 10 * 1024 * 1024,
    video: 50 * 1024 * 1024,
};
const PHONE_RE = /^1[3-9]\d{9}$/;
const LEAD_STATUSES = ['new', 'contacted', 'following', 'won', 'lost'];
const DEFAULT_ADMIN_USERNAME = 'admin';
const DEFAULT_ADMIN_PASSWORD = 'EvTruck@2026';

class HttpError extends Error {
    constructor(status, message, field) {
        super(message);
        this.status = status;
        this.field = field || '';
    }
}

function sendJson(res, status, body, extraHeaders) {
    const payload = JSON.stringify(body);
    res.writeHead(status, Object.assign({
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(payload),
        'Cache-Control': 'no-store',
    }, extraHeaders || {}));
    res.end(payload);
}

function setCors(req, res) {
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Token, X-Client-Id');
}

async function readJson(req) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
        size += chunk.length;
        if (size > JSON_LIMIT) {
            throw new HttpError(413, '请求内容过大');
        }
        chunks.push(chunk);
    }
    if (!chunks.length) {
        return {};
    }
    try {
        return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch (_) {
        throw new HttpError(400, '请求内容不是有效的 JSON');
    }
}

async function readMultipart(req) {
    const contentType = req.headers['content-type'] || '';
    if (!contentType.startsWith('multipart/form-data')) {
        throw new HttpError(400, '请使用 multipart/form-data 上传文件');
    }

    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
        size += chunk.length;
        if (size > FILE_LIMITS.video + 1024 * 1024) {
            throw new HttpError(413, '上传文件过大');
        }
        chunks.push(chunk);
    }

    try {
        const request = new Request('http://localhost/upload', {
            method: 'POST',
            headers: { 'content-type': contentType },
            body: Buffer.concat(chunks),
        });
        return await request.formData();
    } catch (_) {
        throw new HttpError(400, '上传内容无法解析');
    }
}

function safeToken(value, fallback) {
    const token = String(value || '')
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 40);
    return token || fallback;
}

function extensionFor(file, kind) {
    const name = String(file.name || '');
    const match = /\.([a-zA-Z0-9]{1,8})$/.exec(name);
    if (match) {
        return `.${match[1].toLowerCase()}`;
    }
    const byMime = {
        'image/jpeg': '.jpg',
        'image/png': '.png',
        'image/webp': '.webp',
        'image/gif': '.gif',
        'video/mp4': '.mp4',
        'video/quicktime': '.mov',
    };
    return byMime[file.type] || (kind === 'video' ? '.mp4' : '.jpg');
}

function contentKind(file) {
    const type = String(file.type || '');
    if (type.startsWith('image/')) {
        return 'image';
    }
    if (type.startsWith('video/')) {
        return 'video';
    }
    const name = String(file.name || '').toLowerCase();
    if (/\.(mp4|mov|m4v|3gp)$/.test(name)) {
        return 'video';
    }
    if (/\.(jpg|jpeg|png|webp|gif|bmp|heic)$/.test(name)) {
        return 'image';
    }
    return '';
}

async function saveUploadedFile(file, uploadDir, kind, preferredId) {
    if (!file || typeof file.arrayBuffer !== 'function') {
        throw new HttpError(400, '请选择要上传的文件');
    }
    const detectedKind = contentKind(file);
    const expectedKind = kind === 'video' ? 'video' : 'image';
    if (detectedKind !== expectedKind) {
        throw new HttpError(400, expectedKind === 'video' ? '这里只能上传视频' : '这里只能上传图片');
    }
    const limit = expectedKind === 'video' ? FILE_LIMITS.video : FILE_LIMITS.image;
    if (!file.size || file.size > limit) {
        throw new HttpError(413, expectedKind === 'video' ? '视频不能超过 50MB' : '图片不能超过 10MB');
    }

    const id = safeToken(preferredId, crypto.randomUUID());
    const filename = `${id}${extensionFor(file, expectedKind)}`;
    const target = path.join(uploadDir, filename);
    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.promises.writeFile(target, buffer);
    return {
        id,
        filename,
        relativeUrl: `/uploads/${filename}`,
        size: buffer.length,
        mimeType: file.type || '',
        originalName: file.name || filename,
    };
}

function validateLead(body) {
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const need = String(body.need || '').trim();
    if (!name) {
        throw new HttpError(422, '请填写您的称呼', 'name');
    }
    if (name.length > 20) {
        throw new HttpError(422, '称呼请控制在 20 个字以内', 'name');
    }
    if (!PHONE_RE.test(phone)) {
        throw new HttpError(422, '请填写正确的 11 位手机号', 'phone');
    }
    if (need.length > 200) {
        throw new HttpError(422, '需求请控制在 200 个字以内', 'need');
    }
    return { name, phone, need };
}

function textField(body, key, label, maxLength) {
    const value = String(body[key] === undefined || body[key] === null ? '' : body[key]).trim();
    if (!value) {
        throw new HttpError(422, `请填写${label}`, key);
    }
    if (value.length > maxLength) {
        throw new HttpError(422, `${label}不能超过 ${maxLength} 个字`, key);
    }
    return value;
}

function colorField(body, key, fallback) {
    const value = String(body[key] || fallback).trim();
    if (!/^#[0-9a-fA-F]{6}$/.test(value)) {
        throw new HttpError(422, '颜色必须使用 #RRGGBB 格式', key);
    }
    return value.toLowerCase();
}

function validateTruck(body, isCreate) {
    const id = String(body.id || '').trim().toLowerCase();
    if (isCreate && !/^[a-z0-9][a-z0-9_-]{0,31}$/.test(id)) {
        throw new HttpError(422, '车型 ID 只能使用小写字母、数字、下划线和短横线', 'id');
    }
    const highlights = Array.isArray(body.highlights)
        ? body.highlights
        : String(body.highlights || '').split(/\r?\n/);
    const cleanedHighlights = highlights.map((item) => String(item).trim()).filter(Boolean);
    if (!cleanedHighlights.length) {
        throw new HttpError(422, '请至少填写一条车型卖点', 'highlights');
    }
    if (cleanedHighlights.length > 8) {
        throw new HttpError(422, '车型卖点最多填写 8 条', 'highlights');
    }
    const rangeValue = Number(body.rangeValue);
    if (!Number.isFinite(rangeValue) || rangeValue < 0 || rangeValue > 5000) {
        throw new HttpError(422, '续航数值应在 0–5000 之间', 'rangeValue');
    }

    return {
        id,
        model: textField(body, 'model', '车型代号', 20),
        name: textField(body, 'name', '车型名称', 60),
        category: textField(body, 'category', '车型分类', 20),
        tag: textField(body, 'tag', '车型标签', 30),
        sceneTag: textField(body, 'sceneTag', '适用场景', 80),
        price: textField(body, 'price', '参考价格', 40),
        priceNote: textField(body, 'priceNote', '价格说明', 160),
        range: textField(body, 'range', '续航文案', 50),
        rangeValue: Math.round(rangeValue),
        battery: textField(body, 'battery', '电池参数', 80),
        batteryShort: textField(body, 'batteryShort', '电池简称', 40),
        powerShort: textField(body, 'powerShort', '动力简称', 30),
        charge: textField(body, 'charge', '补能说明', 100),
        power: textField(body, 'power', '动力参数', 80),
        load: textField(body, 'load', '载重参数', 50),
        warranty: textField(body, 'warranty', '质保说明', 100),
        highlights: cleanedHighlights,
        suitable: textField(body, 'suitable', '适合工况', 500),
        coverFrom: colorField(body, 'coverFrom', '#0f7d68'),
        coverTo: colorField(body, 'coverTo', '#0a3d33'),
        sortOrder: Number.isFinite(Number(body.sortOrder)) ? Math.round(Number(body.sortOrder)) : 0,
    };
}

function validateSettings(body) {
    const brandInput = body.brand || {};
    const home = body.homepage || {};
    const hero = home.hero || {};
    const calc = home.calc || {};
    const reasonsInput = Array.isArray(home.reasons) ? home.reasons : [];

    if (reasonsInput.length < 1 || reasonsInput.length > 6) {
        throw new HttpError(422, '首页优势需要填写 1–6 项', 'reasons');
    }
    const reasons = reasonsInput.map((item, index) => ({
        id: safeToken(item.id, `reason_${index + 1}`).toLowerCase(),
        title: textField(item, 'title', `第 ${index + 1} 项优势标题`, 30),
        desc: textField(item, 'desc', `第 ${index + 1} 项优势说明`, 120),
    }));

    const statsInput = Array.isArray(home.stats) ? home.stats.slice(0, 4) : [];
    const stats = statsInput.map((item, index) => ({
        value: textField(item, 'value', `第 ${index + 1} 个数据`, 20),
        label: textField(item, 'label', `第 ${index + 1} 个数据说明`, 20),
    }));

    return {
        brand: {
            name: textField(brandInput, 'name', '品牌名称', 30),
            shortName: textField(brandInput, 'shortName', '品牌简称', 15),
            slogan: textField(brandInput, 'slogan', '品牌标语', 60),
            tagline: textField(brandInput, 'tagline', '品牌说明', 120),
            serviceHours: textField(brandInput, 'serviceHours', '服务时间', 60),
        },
        homepage: {
            hero: {
                titleLine1: textField(hero, 'titleLine1', '首屏标题第一行', 30),
                titleLine2: textField(hero, 'titleLine2', '首屏标题第二行', 30),
            },
            stats,
            calc: {
                title: textField(calc, 'title', '测算标题', 30),
                tag: textField(calc, 'tag', '测算提示', 50),
                amount: textField(calc, 'amount', '测算金额', 30),
                unit: textField(calc, 'unit', '测算单位', 20),
                desc: textField(calc, 'desc', '测算说明', 240),
            },
            reasons,
        },
    };
}

function contentTypeFor(filename) {
    const ext = path.extname(filename).toLowerCase();
    return {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp',
        '.gif': 'image/gif',
        '.bmp': 'image/bmp',
        '.mp4': 'video/mp4',
        '.mov': 'video/quicktime',
        '.m4v': 'video/x-m4v',
        '.3gp': 'video/3gpp',
        '.html': 'text/html; charset=utf-8',
        '.js': 'text/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.svg': 'image/svg+xml',
        '.ico': 'image/x-icon',
    }[ext] || 'application/octet-stream';
}

function publicOrigin(req, configuredOrigin) {
    if (configuredOrigin) {
        return configuredOrigin.replace(/\/$/, '');
    }
    return `http://${req.headers.host || '127.0.0.1:3000'}`;
}

function absoluteUrl(origin, value) {
    if (!value) {
        return '';
    }
    return /^https?:\/\//i.test(value) ? value : `${origin}${value}`;
}

function serializeMedia(media, origin) {
    return Object.assign({}, media, {
        fileUrl: absoluteUrl(origin, media.fileUrl),
        posterUrl: absoluteUrl(origin, media.posterUrl),
    });
}

function removeUpload(uploadDir, relativeUrl) {
    if (!relativeUrl || !relativeUrl.startsWith('/uploads/')) {
        return;
    }
    const filename = path.basename(relativeUrl);
    const target = path.join(uploadDir, filename);
    try {
        fs.unlinkSync(target);
    } catch (_) {
        // 文件可能已被手工移除，数据库记录仍应删除。
    }
}

function adminTokenFromRequest(req) {
    const authorization = String(req.headers.authorization || '');
    if (authorization.toLowerCase().startsWith('bearer ')) {
        return authorization.slice(7).trim();
    }
    return String(req.headers['x-admin-token'] || '').trim();
}

function clientIdFromRequest(req) {
    const clientId = String(req.headers['x-client-id'] || '').trim();
    return /^[a-zA-Z0-9_-]{12,96}$/.test(clientId) ? clientId : '';
}

function secureStringEqual(left, right) {
    const a = crypto.createHash('sha256').update(String(left || '')).digest();
    const b = crypto.createHash('sha256').update(String(right || '')).digest();
    return crypto.timingSafeEqual(a, b);
}

async function createMediaFromRequest(req, database, uploadDir, origin) {
    const form = await readMultipart(req);
    const file = form.get('file');
    const requestedType = String(form.get('type') || '');
    const kind = contentKind(file);
    if (!kind) {
        throw new HttpError(400, '请选择图片或视频素材');
    }
    if (requestedType && requestedType !== kind) {
        throw new HttpError(400, '素材类型与文件内容不一致');
    }

    const stored = await saveUploadedFile(file, uploadDir, kind);
    const record = database.addMedia({
        type: kind,
        fileUrl: stored.relativeUrl,
        title: String(form.get('title') || ''),
        originalName: String(form.get('originalName') || stored.originalName),
        mimeType: stored.mimeType,
        size: stored.size,
    });
    return serializeMedia(record, origin);
}

function createBackend(options) {
    const settings = options || {};
    const database = settings.database || openDatabase({ dbPath: settings.dbPath });
    const uploadDir = path.resolve(settings.uploadDir || path.join(__dirname, '..', 'uploads'));
    fs.mkdirSync(uploadDir, { recursive: true });
    const configuredOrigin = settings.publicBaseUrl || process.env.PUBLIC_BASE_URL || '';
    const adminUsername = settings.adminUsername || process.env.ADMIN_USERNAME || DEFAULT_ADMIN_USERNAME;
    const adminPassword = settings.adminPassword || process.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;
    const adminDistSetting = settings.adminDistDir || process.env.ADMIN_DIST_DIR || '';
    const adminDistDir = adminDistSetting ? path.resolve(adminDistSetting) : '';

    const server = http.createServer(async (req, res) => {
        setCors(req, res);
        if (req.method === 'OPTIONS') {
            res.writeHead(204);
            res.end();
            return;
        }

        try {
            const url = new URL(req.url || '/', 'http://localhost');
            const pathname = decodeURIComponent(url.pathname);
            const origin = publicOrigin(req, configuredOrigin);

            // 生产部署时由同一个 Node 服务托管 Vue 3 构建产物，减少额外反向代理依赖。
            if (
                req.method === 'GET'
                && adminDistDir
                && (pathname === '/' || pathname === '/index.html' || pathname.startsWith('/assets/'))
            ) {
                const indexFile = path.join(adminDistDir, 'index.html');
                const relativePath = pathname === '/' || pathname === '/index.html'
                    ? 'index.html'
                    : pathname.replace(/^\/+/, '');
                const target = path.resolve(adminDistDir, relativePath);
                const insideDist = target === adminDistDir || target.startsWith(`${adminDistDir}${path.sep}`);
                if (insideDist && fs.existsSync(target) && fs.statSync(target).isFile()) {
                    const stat = fs.statSync(target);
                    res.writeHead(200, {
                        'Content-Type': contentTypeFor(target),
                        'Content-Length': stat.size,
                        'Cache-Control': pathname === '/' || pathname === '/index.html'
                            ? 'no-cache'
                            : 'public, max-age=31536000, immutable',
                    });
                    fs.createReadStream(target).pipe(res);
                    return;
                }
            }

            if (req.method === 'GET' && pathname === '/') {
                sendJson(res, 200, {
                    ok: true,
                    data: {
                        name: '新能源重卡小程序 API',
                        version: '1.1.0',
                        database: 'SQLite',
                        admin: 'http://127.0.0.1:5173',
                        publicEndpoints: [
                            'GET /api/health',
                            'GET /api/settings',
                            'GET /api/trucks?category=',
                            'GET /api/trucks/:id',
                            'POST /api/leads',
                            'GET /api/media',
                            'GET/PUT /api/chat',
                        ],
                        adminEndpoints: [
                            'POST /api/admin/login',
                            'GET /api/admin/dashboard',
                            'GET/POST/PUT/DELETE /api/admin/trucks',
                            'GET/PATCH/DELETE /api/admin/leads',
                            'GET/POST/DELETE /api/admin/media',
                            'GET/PUT /api/admin/settings',
                            'GET/DELETE /api/admin/chat',
                        ],
                    },
                });
                return;
            }

            if (req.method === 'GET' && pathname === '/api/health') {
                sendJson(res, 200, {
                    ok: true,
                    data: {
                        status: 'up',
                        database: 'connected',
                        stats: database.stats(),
                        time: Date.now(),
                    },
                });
                return;
            }

            /* ---------------- 管理员登录与后台接口 ---------------- */

            if (req.method === 'POST' && pathname === '/api/admin/login') {
                const body = await readJson(req);
                const username = String(body.username || '').trim();
                const password = String(body.password || '');
                if (!username || !secureStringEqual(username, adminUsername) || !secureStringEqual(password, adminPassword)) {
                    throw new HttpError(401, '管理员账号或密码不正确');
                }
                const session = database.createAdminSession(adminUsername);
                sendJson(res, 200, { ok: true, data: session });
                return;
            }

            if (pathname.startsWith('/api/admin/')) {
                const token = adminTokenFromRequest(req);
                const session = database.getAdminSession(token);
                if (!session) {
                    throw new HttpError(401, '管理员登录已失效，请重新登录');
                }

                if (req.method === 'POST' && pathname === '/api/admin/logout') {
                    database.deleteAdminSession(token);
                    sendJson(res, 200, { ok: true, data: { loggedOut: true } });
                    return;
                }

                if (req.method === 'GET' && pathname === '/api/admin/me') {
                    sendJson(res, 200, {
                        ok: true,
                        data: { username: session.username, expiresAt: session.expires_at },
                    });
                    return;
                }

                if (req.method === 'GET' && pathname === '/api/admin/dashboard') {
                    const leads = database.listLeads();
                    const media = database.listMedia().map((item) => serializeMedia(item, origin));
                    sendJson(res, 200, {
                        ok: true,
                        data: {
                            stats: database.stats(),
                            leadStatus: database.leadStatusCounts(),
                            recentLeads: leads.slice(0, 6),
                            recentMedia: media.slice(0, 4),
                        },
                    });
                    return;
                }

                if (req.method === 'GET' && pathname === '/api/admin/trucks') {
                    const trucks = database.listTrucks();
                    sendJson(res, 200, { ok: true, data: trucks, meta: { total: trucks.length } });
                    return;
                }

                if (req.method === 'POST' && pathname === '/api/admin/trucks') {
                    const body = await readJson(req);
                    const truck = validateTruck(body, true);
                    if (database.getTruck(truck.id)) {
                        throw new HttpError(409, '车型 ID 已存在，请更换一个 ID', 'id');
                    }
                    sendJson(res, 201, { ok: true, data: database.createTruck(truck) });
                    return;
                }

                const adminTruckMatch = /^\/api\/admin\/trucks\/([^/]+)$/.exec(pathname);
                if (adminTruckMatch && req.method === 'PUT') {
                    const existing = database.getTruck(adminTruckMatch[1]);
                    if (!existing) {
                        throw new HttpError(404, '没有找到这款车型');
                    }
                    const body = await readJson(req);
                    const truck = validateTruck(Object.assign({}, body, { id: existing.id }), false);
                    sendJson(res, 200, { ok: true, data: database.updateTruck(existing.id, truck) });
                    return;
                }

                if (adminTruckMatch && req.method === 'DELETE') {
                    if (!database.removeTruck(adminTruckMatch[1])) {
                        throw new HttpError(404, '没有找到这款车型');
                    }
                    sendJson(res, 200, { ok: true, data: { id: adminTruckMatch[1] } });
                    return;
                }

                if (req.method === 'GET' && pathname === '/api/admin/leads') {
                    const leads = database.listLeads();
                    sendJson(res, 200, { ok: true, data: leads, meta: { total: leads.length } });
                    return;
                }

                const adminLeadMatch = /^\/api\/admin\/leads\/([^/]+)$/.exec(pathname);
                if (adminLeadMatch && req.method === 'PATCH') {
                    const body = await readJson(req);
                    if (body.status !== undefined && !LEAD_STATUSES.includes(body.status)) {
                        throw new HttpError(422, '线索状态不正确', 'status');
                    }
                    if (body.remark !== undefined && String(body.remark).length > 500) {
                        throw new HttpError(422, '跟进备注不能超过 500 个字', 'remark');
                    }
                    const updated = database.updateLead(adminLeadMatch[1], body);
                    if (!updated) {
                        throw new HttpError(404, '这条线索不存在或已删除');
                    }
                    sendJson(res, 200, { ok: true, data: updated });
                    return;
                }

                if (adminLeadMatch && req.method === 'DELETE') {
                    if (!database.removeLead(adminLeadMatch[1])) {
                        throw new HttpError(404, '这条线索不存在或已删除');
                    }
                    sendJson(res, 200, { ok: true, data: { id: adminLeadMatch[1] } });
                    return;
                }

                if (req.method === 'GET' && pathname === '/api/admin/media') {
                    const media = database.listMedia().map((item) => serializeMedia(item, origin));
                    sendJson(res, 200, { ok: true, data: media, meta: { total: media.length } });
                    return;
                }

                if (req.method === 'POST' && pathname === '/api/admin/media') {
                    const media = await createMediaFromRequest(req, database, uploadDir, origin);
                    sendJson(res, 201, { ok: true, data: media });
                    return;
                }

                const adminMediaMatch = /^\/api\/admin\/media\/([^/]+)$/.exec(pathname);
                if (adminMediaMatch && req.method === 'DELETE') {
                    const removed = database.removeMedia(adminMediaMatch[1]);
                    if (!removed) {
                        throw new HttpError(404, '这个素材不存在或已删除');
                    }
                    removeUpload(uploadDir, removed.fileUrl);
                    removeUpload(uploadDir, removed.posterUrl);
                    sendJson(res, 200, { ok: true, data: { id: removed.id } });
                    return;
                }

                if (req.method === 'GET' && pathname === '/api/admin/settings') {
                    sendJson(res, 200, { ok: true, data: database.getSettings() });
                    return;
                }

                if (req.method === 'PUT' && pathname === '/api/admin/settings') {
                    const body = await readJson(req);
                    const value = validateSettings(body);
                    sendJson(res, 200, { ok: true, data: database.saveSettings(value) });
                    return;
                }

                if (req.method === 'GET' && pathname === '/api/admin/chat') {
                    sendJson(res, 200, { ok: true, data: database.listChat() });
                    return;
                }

                if (req.method === 'DELETE' && pathname === '/api/admin/chat') {
                    database.replaceChat([]);
                    sendJson(res, 200, { ok: true, data: [] });
                    return;
                }

                throw new HttpError(404, '后台接口不存在');
            }

            /* ---------------- 小程序公开接口 ---------------- */

            if (req.method === 'GET' && pathname === '/api/settings') {
                sendJson(res, 200, { ok: true, data: database.getSettings() });
                return;
            }

            if (req.method === 'GET' && pathname === '/api/trucks') {
                const trucks = database.listTrucks(url.searchParams.get('category'));
                sendJson(res, 200, { ok: true, data: trucks, meta: { total: trucks.length } });
                return;
            }

            const truckMatch = /^\/api\/trucks\/([^/]+)$/.exec(pathname);
            if (req.method === 'GET' && truckMatch) {
                const truck = database.getTruck(truckMatch[1]);
                if (!truck) {
                    throw new HttpError(404, '没有找到这款车型');
                }
                sendJson(res, 200, { ok: true, data: truck });
                return;
            }

            if (req.method === 'POST' && pathname === '/api/leads') {
                const body = await readJson(req);
                const clean = validateLead(body);
                const lead = database.addLead(Object.assign({}, body, clean));
                sendJson(res, 201, { ok: true, data: lead });
                return;
            }

            if (req.method === 'GET' && pathname === '/api/media') {
                const media = database.listMedia().map((item) => serializeMedia(item, origin));
                sendJson(res, 200, { ok: true, data: media, meta: { total: media.length } });
                return;
            }

            if (req.method === 'GET' && pathname === '/api/chat') {
                const clientId = clientIdFromRequest(req);
                if (!clientId) {
                    throw new HttpError(400, '缺少客户会话标识');
                }
                sendJson(res, 200, { ok: true, data: database.listChat(clientId) });
                return;
            }

            if (req.method === 'PUT' && pathname === '/api/chat') {
                const clientId = clientIdFromRequest(req);
                if (!clientId) {
                    throw new HttpError(400, '缺少客户会话标识');
                }
                const body = await readJson(req);
                if (!Array.isArray(body.messages)) {
                    throw new HttpError(422, 'messages 必须是数组');
                }
                const messages = database.replaceChat(body.messages, clientId);
                sendJson(res, 200, { ok: true, data: messages });
                return;
            }

            if (req.method === 'GET' && pathname.startsWith('/uploads/')) {
                const filename = path.basename(pathname);
                if (pathname !== `/uploads/${filename}` || !filename) {
                    throw new HttpError(404, '文件不存在');
                }
                const target = path.join(uploadDir, filename);
                if (!fs.existsSync(target)) {
                    throw new HttpError(404, '文件不存在');
                }
                const stat = await fs.promises.stat(target);
                res.writeHead(200, {
                    'Content-Type': contentTypeFor(filename),
                    'Content-Length': stat.size,
                    'Cache-Control': 'public, max-age=86400',
                });
                fs.createReadStream(target).pipe(res);
                return;
            }

            throw new HttpError(404, '接口不存在');
        } catch (error) {
            const status = error instanceof HttpError ? error.status : 500;
            const message = error instanceof HttpError ? error.message : '服务器开小差了，请稍后重试';
            if (status >= 500 && !settings.quiet) {
                console.error(error);
            }
            sendJson(res, status, {
                ok: false,
                error: {
                    message,
                    field: error instanceof HttpError ? error.field : '',
                },
            });
        }
    });

    return {
        server,
        database,
        uploadDir,
        listen(port, host) {
            return new Promise((resolve, reject) => {
                server.once('error', reject);
                server.listen(port, host, () => {
                    server.off('error', reject);
                    resolve(server.address());
                });
            });
        },
        close() {
            return new Promise((resolve) => {
                server.close(() => {
                    database.close();
                    resolve();
                });
            });
        },
    };
}

module.exports = {
    createBackend,
    DEFAULT_ADMIN_USERNAME,
    DEFAULT_ADMIN_PASSWORD,
};
