#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/www/wwwroot/XNY-CAR}"
SERVICE_NAME="xny-car-api"
ENV_FILE="${APP_DIR}/server/.env"
DATA_DIR="${APP_DIR}/server/data"
UPLOAD_DIR="${APP_DIR}/server/uploads"
ADMIN_USERNAME="${ADMIN_USERNAME:-admin}"

if [[ ! -f "${APP_DIR}/server/src/index.js" ]]; then
  echo "项目目录不存在或代码尚未拉取：${APP_DIR}" >&2
  exit 1
fi

id www >/dev/null 2>&1 || useradd --system --home-dir /www --shell /sbin/nologin www
mkdir -p "${DATA_DIR}" "${UPLOAD_DIR}"
chown -R www:www "${DATA_DIR}" "${UPLOAD_DIR}"
chmod 750 "${DATA_DIR}" "${UPLOAD_DIR}"

if [[ ! -f "${ENV_FILE}" ]]; then
  if [[ -z "${ADMIN_PASSWORD:-}" ]]; then
    ADMIN_PASSWORD="$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | cut -c1-20)"
  fi
  umask 077
  {
    printf 'HOST=0.0.0.0\n'
    printf 'PORT=3000\n'
    printf 'ADMIN_USERNAME=%s\n' "${ADMIN_USERNAME}"
    printf 'ADMIN_PASSWORD=%s\n' "${ADMIN_PASSWORD}"
    printf 'ADMIN_DIST_DIR=%s/admin/dist\n' "${APP_DIR}"
    printf 'DB_PATH=%s/evt.sqlite\n' "${DATA_DIR}"
    printf 'UPLOAD_DIR=%s\n' "${UPLOAD_DIR}"
  } > "${ENV_FILE}"
  chown www:www "${ENV_FILE}"
  chmod 600 "${ENV_FILE}"
  echo "ADMIN_USERNAME=${ADMIN_USERNAME}"
  echo "ADMIN_PASSWORD=${ADMIN_PASSWORD}"
else
  chown www:www "${ENV_FILE}"
  chmod 600 "${ENV_FILE}"
  echo "检测到已有 ${ENV_FILE}，保留现有管理员密码。"
fi

cat > "/etc/systemd/system/${SERVICE_NAME}.service" <<EOF
[Unit]
Description=XNY-CAR Mini Program API and Admin
After=network.target

[Service]
Type=simple
User=www
Group=www
WorkingDirectory=${APP_DIR}/server
EnvironmentFile=${ENV_FILE}
ExecStart=/usr/bin/node --disable-warning=ExperimentalWarning src/index.js
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
EOF

chmod 644 "/etc/systemd/system/${SERVICE_NAME}.service"
systemctl daemon-reload
systemctl enable "${SERVICE_NAME}"
systemctl restart "${SERVICE_NAME}"
systemctl --no-pager --full status "${SERVICE_NAME}" | sed -n '1,14p'
