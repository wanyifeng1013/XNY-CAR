/**
 * 实拍素材选择与保存。
 * 选中的图片 / 视频会保存到小程序的本地用户目录（wx.env.USER_DATA_PATH），
 * 重启小程序后仍然可以显示；只保存在这台手机上。
 */

const fs = wx.getFileSystemManager();

const IMAGE_MAX = 10 * 1024 * 1024;
const VIDEO_MAX = 50 * 1024 * 1024;

function extOf(path, fallback) {
    const match = /\.([a-zA-Z0-9]+)(?:\?|$)/.exec(path || '');
    return match ? `.${match[1].toLowerCase()}` : fallback;
}

function saveToUserDir(tempFilePath, ext) {
    return new Promise((resolve) => {
        const filePath = `${wx.env.USER_DATA_PATH}/evt_${Date.now()}_${Math.random()
            .toString(36)
            .slice(2, 7)}${ext}`;
        fs.saveFile({
            tempFilePath,
            filePath,
            success: (res) => resolve({ path: res.savedFilePath || filePath, persisted: true }),
            fail: () => resolve({ path: tempFilePath, persisted: false }),
        });
    });
}

function chooseMedia(count) {
    return new Promise((resolve, reject) => {
        wx.chooseMedia({
            count: count || 9,
            mediaType: ['image', 'video'],
            sourceType: ['album', 'camera'],
            sizeType: ['compressed'],
            maxDuration: 60,
            success: resolve,
            fail: reject,
        });
    });
}

/**
 * 选择并保存素材。
 * 返回 { ok, list, skipped } ；用户主动取消时 ok 为 false 且 cancelled 为 true。
 */
async function pickAndSave(count) {
    let res;
    try {
        res = await chooseMedia(count);
    } catch (err) {
        const msg = (err && err.errMsg) || '';
        if (msg.indexOf('cancel') !== -1) {
            return { ok: false, cancelled: true, list: [], skipped: 0 };
        }
        return { ok: false, error: '无法打开相册，请检查是否授权了相册 / 相机权限', list: [], skipped: 0 };
    }

    const files = (res && res.tempFiles) || [];
    const list = [];
    let skipped = 0;

    for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        const isVideo = file.fileType === 'video';
        const size = file.size || 0;

        if (isVideo && size > VIDEO_MAX) {
            skipped += 1;
            continue;
        }
        if (!isVideo && size > IMAGE_MAX) {
            skipped += 1;
            continue;
        }

        const saved = await saveToUserDir(file.tempFilePath, isVideo ? extOf(file.tempFilePath, '.mp4') : extOf(file.tempFilePath, '.jpg'));

        let poster = '';
        if (isVideo && file.thumbTempFilePath) {
            const savedPoster = await saveToUserDir(file.thumbTempFilePath, '.jpg');
            poster = savedPoster.path;
        }

        list.push({
            type: isVideo ? 'video' : 'image',
            filePath: saved.path,
            poster,
            persisted: saved.persisted,
        });
    }

    return { ok: true, list, skipped };
}

/** 只删除小程序自己保存到用户目录里的文件 */
function removeFiles(paths) {
    (paths || []).forEach((path) => {
        if (!path || path.indexOf(wx.env.USER_DATA_PATH) !== 0) {
            return;
        }
        try {
            fs.unlink({ filePath: path, fail: () => {} });
        } catch (e) {
            // 文件不存在或已删除，忽略
        }
    });
}

module.exports = {
    pickAndSave,
    removeFiles,
};
