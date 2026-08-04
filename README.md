# PUBG 双枪卡通挑战

Next.js 版枪械挑战转盘：注册/登录账号后，每局抽取 **2 把枪**，挑战历史按天保存在账号里。

## 开发

```bash
npm install
cp .env.example .env.local   # 本地可不填 DATABASE_URL，继续用 data/users.json
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)

## 功能

- 账号注册 / 登录（Cookie 会话）
- 存储：本地 `data/users.json`；生产用 Neon Postgres（`DATABASE_URL`）
- 每局连续转两次，抽出两把不同枪械
- 确认后从转盘移除，并写入当日挑战历史

## 部署到 Vercel + Neon

1. 在 [Neon](https://neon.tech) 建免费项目，复制连接串  
2. 把现有账号导入数据库：

```bash
# .env.local 里写好 DATABASE_URL 后
npm run db:migrate
```

3. 推送代码到 GitHub，在 [Vercel](https://vercel.com) Import 该仓库  
4. Vercel → Project → Settings → Environment Variables 添加：

| 变量 | 说明 |
|------|------|
| `DATABASE_URL` | Neon 连接串 |
| `AUTH_SECRET` | 随机长字符串，如 `openssl rand -hex 32` |

5. Redeploy。域名可在 Vercel 绑定 `wheel.pubgbox.com.cn`，DNS 指到 Vercel 即可（海外托管，无需备案）。
