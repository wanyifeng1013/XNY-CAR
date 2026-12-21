function pad(value) {
    return value < 10 ? `0${value}` : `${value}`;
}

/** 12月21日 14:30 */
function formatTime(ts) {
    const date = new Date(ts || Date.now());
    return `${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** 12-21 14:30 */
function formatShort(ts) {
    const date = new Date(ts || Date.now());
    return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

module.exports = {
    formatTime,
    formatShort,
};
