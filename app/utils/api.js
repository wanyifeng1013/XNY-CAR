const { API_BASE_URL } = require('../config');

const OVERRIDE_KEY = 'evt_api_base_url';

function baseUrl() {
    let configured = '';
    try {
        configured = wx.getStorageSync(OVERRIDE_KEY) || '';
    } catch (_) {
        configured = '';
    }
    return String(configured || API_BASE_URL).replace(/\/+$/, '');
}

function makeError(message, extra) {
    const error = new Error(message || '网络请求失败');
    Object.assign(error, extra || {});
    return error;
}

function parseResponseBody(raw, fallbackMessage) {
    let body;
    try {
        body = typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch (_) {
        throw makeError(fallbackMessage || '服务器返回的数据格式不正确');
    }
    if (!body || body.ok !== true) {
        const detail = body && body.error;
        throw makeError(
            (detail && detail.message) || fallbackMessage || '请求失败，请稍后重试',
            { field: detail && detail.field }
        );
    }
    return body;
}

function request(pathname, options) {
    const config = options || {};
    return new Promise((resolve, reject) => {
        wx.request({
            url: `${baseUrl()}${pathname}`,
            method: config.method || 'GET',
            data: config.data,
            header: Object.assign({
                'content-type': 'application/json',
            }, config.headers || {}),
            timeout: 15000,
            success(res) {
                try {
                    if (res.statusCode < 200 || res.statusCode >= 300) {
                        const body = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
                        const detail = body && body.error;
                        reject(makeError(
                            (detail && detail.message) || `请求失败（${res.statusCode}）`,
                            { statusCode: res.statusCode, field: detail && detail.field }
                        ));
                        return;
                    }
                    resolve(parseResponseBody(res.data).data);
                } catch (error) {
                    reject(error);
                }
            },
            fail(error) {
                reject(makeError('后端未连接，请先启动 server 服务', {
                    cause: error,
                }));
            },
        });
    });
}

function uploadFile(pathname, filePath, formData) {
    return new Promise((resolve, reject) => {
        if (!filePath) {
            reject(makeError('没有可上传的文件'));
            return;
        }
        wx.uploadFile({
            url: `${baseUrl()}${pathname}`,
            filePath,
            name: 'file',
            formData: formData || {},
            timeout: 120000,
            success(res) {
                try {
                    if (res.statusCode < 200 || res.statusCode >= 300) {
                        let body = null;
                        try {
                            body = JSON.parse(res.data);
                        } catch (_) {
                            body = null;
                        }
                        const detail = body && body.error;
                        reject(makeError(
                            (detail && detail.message) || `上传失败（${res.statusCode}）`,
                            { statusCode: res.statusCode }
                        ));
                        return;
                    }
                    resolve(parseResponseBody(res.data, '上传失败，请稍后重试').data);
                } catch (error) {
                    reject(error);
                }
            },
            fail(error) {
                reject(makeError('素材上传失败，请检查后端服务和网络', { cause: error }));
            },
        });
    });
}

module.exports = {
    baseUrl,
    request,
    uploadFile,
};
