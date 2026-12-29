const fs = require('node:fs');
const path = require('node:path');

function loadEnv() {
    const envPath = path.join(__dirname, '..', '.env');
    if (!fs.existsSync(envPath)) {
        return;
    }
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    lines.forEach((line) => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#') || trimmed.indexOf('=') === -1) {
            return;
        }
        const index = trimmed.indexOf('=');
        const key = trimmed.slice(0, index).trim();
        const value = trimmed.slice(index + 1).trim().replace(/^(["'])(.*)\1$/, '$2');
        if (key && process.env[key] === undefined) {
            process.env[key] = value;
        }
    });
}

module.exports = {
    loadEnv,
};
