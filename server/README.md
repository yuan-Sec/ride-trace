# RideTrace API

Express + PostgreSQL/PostGIS 后端，为微信小程序提供登录、路线、打卡、收藏、上传和用户治理接口。

## 本地运行

```powershell
Copy-Item .env.example .env
npm install
npm run migrate
npm run dev
```

也可在项目根目录运行 `docker compose up --build`，数据库迁移会自动执行。

## 验证

```powershell
npm test
```

容器启动后可对一次性测试账号执行完整业务链路（末尾自动注销清理）：

```powershell
npm run test:smoke
```

开发模式中只有显式设置 `WECHAT_MOCK_LOGIN=true` 才会跳过微信 `jscode2session`，并依据客户端 code 创建隔离的测试用户。正式环境会强制要求真实微信凭据和非默认 JWT 密钥。

## 部署提醒

- 将上传目录换成带内容审核的对象存储；本地磁盘仅适合开发与小规模试运行。
- API 域名必须启用 HTTPS，并配置到微信公众平台 request/uploadFile/downloadFile 合法域名。
- 在反向代理处限制请求体、设置超时，并收集结构化日志与错误告警。
- 定期备份 PostgreSQL，并在生产变更前单独执行迁移。
