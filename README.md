# 骑迹 RideTrace

面向摩托车骑手的路线发现、分享与打卡微信小程序。本目录是从只读附件复制出的可维护工作副本。

## 当前架构

- 客户端：微信原生小程序（JavaScript / WXML / WXSS）
- 后端：`server/` 下的 Node.js / Express REST API
- 数据库：PostgreSQL + PostGIS
- 地图坐标：小程序端统一使用 GCJ-02
- `cloudfunctions/`：历史参考实现，不再作为运行时数据源

开发者工具默认请求 `http://127.0.0.1:3100`；真机调试需改为电脑的局域网 IP。体验版和正式版使用 `https://ride.teamspeakk.xyz`，上线前必须在微信公众平台配置为合法域名。

## 启动本地后端

最省事的方式是使用 Docker Desktop：

```bash
docker compose up --build
```

服务启动时会自动执行数据库迁移，健康检查地址为 `http://127.0.0.1:3000/health`。本地环境开启模拟登录；正式部署必须配置真实的 `WECHAT_APP_ID`、`WECHAT_APP_SECRET` 和强随机 `JWT_SECRET`。

不使用 Docker 时：

```bash
cd server
npm install
copy .env.example .env
npm run migrate
npm run dev
```

## 阿里云生产部署

生产用单机部署文件在 [deploy/](deploy/README.md)。它复用主机 Nginx 通过 HTTPS 发布 API，数据库仅在 Docker 内网可达；切勿直接复用本地演示服务或把数据库端口暴露到公网。

## 本地检查

```bash
npm test
```

检查包括 JavaScript 语法、JSON 格式以及地图距离/路径抽稀单元测试。

## 文档

- [后端接口契约](docs/API_CONTRACT.md)
- [产品与技术路线图](docs/ROADMAP.md)
- [发布检查清单](docs/RELEASE_CHECKLIST.md)

## 近期开发重点

1. 完成单城市种子路线和真机测试。
2. 部署备案 HTTPS 域名、对象存储和日志监控。
3. 增加管理端内容审核与路线编辑能力。
4. 验证用户需求后，再开发 Flutter 记录端。
