#!/usr/bin/env bash
# 一键部署到宝塔服务器（本地执行）
# 默认目录: /www/wwwroot/pubg-gun-challenge
#
# 用法:
#   ./scripts/deploy.sh
#   DEPLOY_SITE=你的域名 ./scripts/deploy.sh

set -euo pipefail

HOST="${DEPLOY_HOST:-150.158.148.18}"
USER="${DEPLOY_USER:-ubuntu}"
SITE_NAME="${DEPLOY_SITE:-pubg-gun-challenge}"
REMOTE_DIR="${DEPLOY_DIR:-/www/wwwroot/${SITE_NAME}}"
STAGING_DIR="${DEPLOY_STAGING:-/home/${USER}/.pubg-gun-deploy-staging}"
APP_NAME="${DEPLOY_APP_NAME:-pubg-gun}"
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
  -o ControlPersist=120
  -o ConnectTimeout=15
  -o ServerAliveInterval=30
)

cleanup() {
  ssh -O exit "${SSH_OPTS[@]}" "$SSH_TARGET" >/dev/null 2>&1 || true
  rm -rf "$CONTROL_DIR"
}
trap cleanup EXIT

echo "==> 部署目标: ${SSH_TARGET}:${REMOTE_DIR}"
echo "==> 如提示输入密码，先输 SSH 密码；构建阶段若提示，再输 sudo 密码"

echo "==> 建立 SSH 连接"
ssh "${SSH_OPTS[@]}" -o PreferredAuthentications=publickey,password,keyboard-interactive \
  "$SSH_TARGET" "echo ok" >/dev/null

echo "==> 同步代码到临时目录"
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

# 生成远程脚本文件（避免 ssh -tt + stdin 把脚本当成交互输入）
cat > "$LOCAL_REMOTE_SH" <<EOF
#!/usr/bin/env bash
set -euo pipefail

STAGING='${STAGING_DIR}'
REMOTE_DIR='${REMOTE_DIR}'
APP_NAME='${APP_NAME}'
RUN_USER="\$(whoami)"

load_node_env() {
  export NVM_DIR="\${NVM_DIR:-\$HOME/.nvm}"
  if [[ -s "\$NVM_DIR/nvm.sh" ]]; then
    . "\$NVM_DIR/nvm.sh"
  fi
  if command -v fnm >/dev/null 2>&1 || [[ -x "\$HOME/.local/share/fnm/fnm" ]]; then
    export PATH="\$HOME/.local/share/fnm:\$PATH"
    eval "\$(fnm env 2>/dev/null || true)"
  fi
  if [[ -s "\$HOME/.bashrc" ]]; then
    . "\$HOME/.bashrc" >/dev/null 2>&1 || true
  fi
  if [[ -s "\$HOME/.profile" ]]; then
    . "\$HOME/.profile" >/dev/null 2>&1 || true
  fi
  export PATH="/usr/local/bin:/usr/bin:\$HOME/.local/bin:\$PATH"
  if [[ -d "\$HOME/.nvm/versions/node" ]]; then
    LATEST_NODE="\$(ls -1d "\$HOME/.nvm/versions/node"/v* 2>/dev/null | sort -V | tail -n 1 || true)"
    if [[ -n "\${LATEST_NODE:-}" ]]; then
      export PATH="\$LATEST_NODE/bin:\$PATH"
    fi
  fi
}

load_node_env

if ! command -v node >/dev/null 2>&1; then
  echo "错误: 找不到 node"
  exit 1
fi
if ! command -v npm >/dev/null 2>&1; then
  echo "错误: 找不到 npm"
  exit 1
fi
if ! command -v pm2 >/dev/null 2>&1; then
  echo "==> 安装 pm2"
  npm i -g pm2
fi

echo "==> Node: \$(node -v) | npm: \$(npm -v) | pm2: \$(pm2 -v)"

echo "==> 安装到 \${REMOTE_DIR}（需要 sudo）"
sudo mkdir -p "\$REMOTE_DIR/data"
TMP_KEEP="\$(mktemp -d)"
if [[ -f "\$REMOTE_DIR/data/users.json" ]]; then
  sudo cp -a "\$REMOTE_DIR/data/users.json" "\$TMP_KEEP/users.json"
fi
if [[ -f "\$REMOTE_DIR/.env.local" ]]; then
  sudo cp -a "\$REMOTE_DIR/.env.local" "\$TMP_KEEP/.env.local"
fi

# 宝塔会给 .user.ini 加不可删属性，同步时必须排除
sudo chattr -i "\$REMOTE_DIR/.user.ini" 2>/dev/null || true

sudo rsync -a --delete \\
  --exclude 'data/*.json' \\
  --exclude '.env.local' \\
  --exclude 'node_modules/' \\
  --exclude '.next/' \\
  --exclude '.user.ini' \\
  --exclude '.htaccess' \\
  --exclude '.well-known/' \\
  "\$STAGING/" "\$REMOTE_DIR/"

if [[ -f "\$TMP_KEEP/users.json" ]]; then
  sudo mkdir -p "\$REMOTE_DIR/data"
  sudo cp -a "\$TMP_KEEP/users.json" "\$REMOTE_DIR/data/users.json"
fi
if [[ -f "\$TMP_KEEP/.env.local" ]]; then
  sudo cp -a "\$TMP_KEEP/.env.local" "\$REMOTE_DIR/.env.local"
fi
rm -rf "\$TMP_KEEP"

# 恢复属主时跳过仍可能锁住的宝塔文件
sudo chown -R "\$RUN_USER:\$RUN_USER" "\$REMOTE_DIR" 2>/dev/null || true
sudo chown -R "\$RUN_USER:\$RUN_USER" \\
  "\$REMOTE_DIR"/* "\$REMOTE_DIR"/.[!.]* 2>/dev/null || true
# 若 .user.ini 仍存在，保持 www 可读即可
if [[ -f "\$REMOTE_DIR/.user.ini" ]]; then
  sudo chattr +i "\$REMOTE_DIR/.user.ini" 2>/dev/null || true
fi
cd "\$REMOTE_DIR"

if [[ ! -f .env.local ]]; then
  echo "==> 首次部署：生成 .env.local"
  SECRET="\$(openssl rand -hex 32 2>/dev/null || head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \\n')"
  printf 'AUTH_SECRET=%s\\n' "\$SECRET" > .env.local
fi

mkdir -p data
echo "==> npm ci"
npm ci
echo "==> npm run build"
npm run build

export NODE_ENV=production
if pm2 describe "\$APP_NAME" >/dev/null 2>&1; then
  echo "==> 重启 pm2: \$APP_NAME"
  pm2 restart "\$APP_NAME" --update-env
else
  echo "==> 启动 pm2: \$APP_NAME"
  NODE_BIN="\$(command -v node)"
  NPM_BIN="\$(command -v npm)"
  pm2 start "\$NPM_BIN" --name "\$APP_NAME" --cwd "\$REMOTE_DIR" --interpreter "\$NODE_BIN" -- start
fi
pm2 save

echo
echo "==> 部署成功"
pm2 show "\$APP_NAME" | sed -n '1,25p'
echo
echo "代码目录: \$REMOTE_DIR"
echo "本机探测: curl -I http://127.0.0.1:3000"
echo "宝塔: 网站反向代理到 http://127.0.0.1:3000"
EOF

REMOTE_SH_PATH="${STAGING_DIR}/.remote-deploy.sh"
echo "==> 上传远程部署脚本"
scp "${SSH_OPTS[@]}" "$LOCAL_REMOTE_SH" "${SSH_TARGET}:${REMOTE_SH_PATH}"
ssh "${SSH_OPTS[@]}" "$SSH_TARGET" "chmod +x '${REMOTE_SH_PATH}'"

echo "==> 执行远程部署（此处可能要求输入 sudo 密码）"
# 只用 -t 分配终端给 sudo；脚本从文件执行，不再走 stdin
ssh -t "${SSH_OPTS[@]}" "$SSH_TARGET" "bash '${REMOTE_SH_PATH}'"

echo
echo "==> 本地侧完成"
echo "服务器目录: ${REMOTE_DIR}"
echo "请到宝塔添加/配置站点，反向代理到 http://127.0.0.1:3000"
