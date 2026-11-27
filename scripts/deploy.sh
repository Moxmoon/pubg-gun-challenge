#!/usr/bin/env bash
# 部署「打包产物」到宝塔站点目录（非完整源码）
#
# 流程：源码同步到私有目录构建 → 只把 standalone 运行包放到 wwwroot → pm2 启动
#
# 用法:
#   ./scripts/deploy.sh
#   DEPLOY_SITE=wheel.pubgbox.com.cn ./scripts/deploy.sh

set -euo pipefail

HOST="${DEPLOY_HOST:-150.158.148.18}"
USER="${DEPLOY_USER:-ubuntu}"
SITE_NAME="${DEPLOY_SITE:-wheel.pubgbox.com.cn}"
REMOTE_DIR="${DEPLOY_DIR:-/www/wwwroot/${SITE_NAME}}"
STAGING_DIR="${DEPLOY_STAGING:-/home/${USER}/.pubg-gun-deploy-staging}"
APP_NAME="${DEPLOY_APP_NAME:-pubg-gun}"
APP_PORT="${DEPLOY_PORT:-3000}"
SSH_TARGET="${USER}@${HOST}"

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

CONTROL_DIR="${TMPDIR:-/tmp}/pubg-gun-ssh-$$"
CONTROL_PATH="${CONTROL_DIR}/control.sock"
LOCAL_REMOTE_SH="${CONTROL_DIR}/remote-deploy.sh"
mkdir -p "$CONTROL_DIR"
chmod 700 "$CONTROL_DIR"

SSH_OPTS=(
  -o ControlMaster=auto
  -o "ControlPath=${CONTROL_PATH}"
  -o ControlPersist=180
  -o ConnectTimeout=15
  -o ServerAliveInterval=30
)

cleanup() {
  ssh -O exit "${SSH_OPTS[@]}" "$SSH_TARGET" >/dev/null 2>&1 || true
  rm -rf "$CONTROL_DIR"
}
trap cleanup EXIT

echo "==> 部署目标: ${SSH_TARGET}:${REMOTE_DIR}"
echo "==> 模式: 服务器构建 standalone，wwwroot 只保留运行包"
echo "==> 如提示输入密码，先输 SSH；构建阶段可能再输 sudo"

echo "==> 建立 SSH 连接"
ssh "${SSH_OPTS[@]}" -o PreferredAuthentications=publickey,password,keyboard-interactive \
  "$SSH_TARGET" "echo ok" >/dev/null

echo "==> 同步源码到私有构建目录（不在 wwwroot）"
ssh "${SSH_OPTS[@]}" "$SSH_TARGET" "mkdir -p '${STAGING_DIR}'"
rsync -az --delete \
  --exclude '.git/' \
  --exclude 'node_modules/' \
  --exclude '.next/' \
  --exclude 'out/' \
  --exclude 'data/*.json' \
  --exclude '.env' \
  --exclude '.env.*' \
  --exclude '.DS_Store' \
  --exclude '*.log' \
  --exclude '.cursor/' \
  --exclude 'agent-transcripts/' \
  -e "ssh ${SSH_OPTS[*]}" \
  "$ROOT_DIR/" \
  "${SSH_TARGET}:${STAGING_DIR}/"

cat > "$LOCAL_REMOTE_SH" <<REMOTE_EOF
#!/usr/bin/env bash
set -euo pipefail

STAGING='${STAGING_DIR}'
REMOTE_DIR='${REMOTE_DIR}'
APP_NAME='${APP_NAME}'
APP_PORT='${APP_PORT}'
RUN_USER="\$(whoami)"
RELEASE_DIR="\$STAGING/.release"

load_node_env() {
  export NVM_DIR="\${NVM_DIR:-\$HOME/.nvm}"
  [[ -s "\$NVM_DIR/nvm.sh" ]] && . "\$NVM_DIR/nvm.sh"
  [[ -s "\$HOME/.bashrc" ]] && . "\$HOME/.bashrc" >/dev/null 2>&1 || true
  [[ -s "\$HOME/.profile" ]] && . "\$HOME/.profile" >/dev/null 2>&1 || true
  export PATH="/usr/local/bin:/usr/bin:\$HOME/.local/bin:\$PATH"
  if [[ -d "\$HOME/.nvm/versions/node" ]]; then
    LATEST_NODE="\$(ls -1d "\$HOME/.nvm/versions/node"/v* 2>/dev/null | sort -V | tail -n 1 || true)"
    [[ -n "\${LATEST_NODE:-}" ]] && export PATH="\$LATEST_NODE/bin:\$PATH"
  fi
}

load_node_env
command -v node >/dev/null
command -v npm >/dev/null
command -v pm2 >/dev/null 2>&1 || npm i -g pm2
echo "==> Node: \$(node -v) | npm: \$(npm -v) | pm2: \$(pm2 -v)"

cd "\$STAGING"
echo "==> 安装依赖并构建 standalone"
npm ci
npm run build

if [[ ! -f .next/standalone/server.js ]]; then
  echo "错误: 未找到 .next/standalone/server.js"
  exit 1
fi

echo "==> 组装运行包"
rm -rf "\$RELEASE_DIR"
mkdir -p "\$RELEASE_DIR"
cp -a .next/standalone/. "\$RELEASE_DIR/"
mkdir -p "\$RELEASE_DIR/.next"
cp -a .next/static "\$RELEASE_DIR/.next/static"
[[ -d public ]] && cp -a public "\$RELEASE_DIR/public"
mkdir -p "\$RELEASE_DIR/data"

echo "==> 发布到 \$REMOTE_DIR（仅运行包）"
sudo mkdir -p "\$REMOTE_DIR"
TMP_KEEP="\$(mktemp -d)"
[[ -f "\$REMOTE_DIR/data/users.json" ]] && sudo cp -a "\$REMOTE_DIR/data/users.json" "\$TMP_KEEP/users.json" || true
[[ -f "\$REMOTE_DIR/.env.local" ]] && sudo cp -a "\$REMOTE_DIR/.env.local" "\$TMP_KEEP/.env.local" || true
sudo chattr -i "\$REMOTE_DIR/.user.ini" 2>/dev/null || true

sudo find "\$REMOTE_DIR" -mindepth 1 -maxdepth 1 \\
  ! -name '.user.ini' \\
  ! -name '.htaccess' \\
  ! -name '.well-known' \\
  -exec rm -rf {} +

sudo rsync -a \\
  --exclude '.user.ini' \\
  --exclude '.htaccess' \\
  --exclude '.well-known/' \\
  "\$RELEASE_DIR/" "\$REMOTE_DIR/"

sudo mkdir -p "\$REMOTE_DIR/data"
if [[ -f "\$TMP_KEEP/users.json" ]]; then
  sudo cp -a "\$TMP_KEEP/users.json" "\$REMOTE_DIR/data/users.json"
fi
if [[ -f "\$TMP_KEEP/.env.local" ]]; then
  sudo cp -a "\$TMP_KEEP/.env.local" "\$REMOTE_DIR/.env.local"
else
  SECRET="\$(openssl rand -hex 32 2>/dev/null || head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \\n')"
  printf 'AUTH_SECRET=%s\\n' "\$SECRET" | sudo tee "\$REMOTE_DIR/.env.local" >/dev/null
fi
rm -rf "\$TMP_KEEP"

sudo chown -R "\$RUN_USER:\$RUN_USER" "\$REMOTE_DIR" 2>/dev/null || true
[[ -f "\$REMOTE_DIR/.user.ini" ]] && sudo chattr +i "\$REMOTE_DIR/.user.ini" 2>/dev/null || true

cd "\$REMOTE_DIR"
# standalone 的 server.js 不会自动读 .env.local，必须写进 pm2 env
AUTH_SECRET_VAL="\$(grep -E '^AUTH_SECRET=' .env.local 2>/dev/null | head -n1 | cut -d= -f2- | tr -d '\\r' || true)"
DATABASE_URL_VAL="\$(grep -E '^DATABASE_URL=' .env.local 2>/dev/null | head -n1 | cut -d= -f2- | tr -d '\\r' || true)"
NODE_BIN="\$(command -v node)"

if [[ -z "\$DATABASE_URL_VAL" ]]; then
  echo "警告: .env.local 没有 DATABASE_URL，将回退到 data/users.json（与本地 Neon 账号可能不一致）"
fi

APP_NAME="\$APP_NAME" REMOTE_DIR="\$REMOTE_DIR" NODE_BIN="\$NODE_BIN" APP_PORT="\$APP_PORT" \\
AUTH_SECRET_VAL="\$AUTH_SECRET_VAL" DATABASE_URL_VAL="\$DATABASE_URL_VAL" \\
node -e 'const fs=require("fs");const env={NODE_ENV:"production",PORT:process.env.APP_PORT,HOSTNAME:"127.0.0.1",AUTH_SECRET:process.env.AUTH_SECRET_VAL||""};if(process.env.DATABASE_URL_VAL)env.DATABASE_URL=process.env.DATABASE_URL_VAL;const cfg={apps:[{name:process.env.APP_NAME,cwd:process.env.REMOTE_DIR,script:"server.js",interpreter:process.env.NODE_BIN,env}]};fs.writeFileSync("ecosystem.config.cjs","module.exports = "+JSON.stringify(cfg,null,2)+";\\n");'

echo "==> 重启 pm2（使用 standalone server.js）"
pm2 delete "\$APP_NAME" >/dev/null 2>&1 || true
pm2 start "\$REMOTE_DIR/ecosystem.config.cjs"
pm2 save

sleep 1
echo "==> 健康检查"
curl -sS -o /dev/null -w "local_http:%{http_code}\\n" --connect-timeout 5 "http://127.0.0.1:\${APP_PORT}/" || true
pm2 show "\$APP_NAME" | sed -n '1,30p'
echo
echo "==> 部署成功（wwwroot 仅为 standalone 运行包）"
echo "目录: \$REMOTE_DIR"
echo "请确认宝塔反向代理 -> http://127.0.0.1:\${APP_PORT}"
REMOTE_EOF

REMOTE_SH_PATH="${STAGING_DIR}/.remote-deploy.sh"
echo "==> 上传远程部署脚本"
scp "${SSH_OPTS[@]}" "$LOCAL_REMOTE_SH" "${SSH_TARGET}:${REMOTE_SH_PATH}"
ssh "${SSH_OPTS[@]}" "$SSH_TARGET" "chmod +x '${REMOTE_SH_PATH}'"

echo "==> 执行远程构建与发布"
ssh -t "${SSH_OPTS[@]}" "$SSH_TARGET" "bash '${REMOTE_SH_PATH}'"

echo
echo "==> 本地侧完成"
echo "站点目录: ${REMOTE_DIR}"
echo
echo "若 https://wheel.pubgbox.com.cn 仍打不开，请在宝塔检查："
echo "  1. 网站域名 = wheel.pubgbox.com.cn，根目录 = ${REMOTE_DIR}"
echo "  2. 反向代理目标 = http://127.0.0.1:${APP_PORT}"
echo "  3. SSL 已申请；云安全组放行 80/443"
echo "  4. pm2 show ${APP_NAME} 的 exec cwd 必须是 ${REMOTE_DIR}"
