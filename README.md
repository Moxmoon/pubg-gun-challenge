# PUBG 双枪卡通挑战

Next.js 版枪械挑战转盘：注册/登录账号后，每局抽取 **2 把枪**，挑战历史按天保存在账号里。

## 开发

```bash
npm install
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)

## 功能

- 账号注册 / 登录（Cookie 会话，数据存在 `data/users.json`）
- 每局连续转两次，抽出两把不同枪械
- 确认后从转盘移除，并写入当日挑战历史
- 战术场地风 UI（雾灰网格 + 信号绿点缀）
