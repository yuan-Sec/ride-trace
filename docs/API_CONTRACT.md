# 骑迹 REST API 契约（v1）

## 通用约定

- Base URL：正式环境必须为已备案 HTTPS 域名。
- 鉴权：`Authorization: Bearer <token>`。
- 坐标：接口内 `lat/lng/path` 默认为 GCJ-02；GPX 导入导出时显式转换 WGS-84。
- 时间：ISO 8601 UTC 字符串。
- 成功响应：`{ "code": 0, "message": "success", "data": {} }`。
- 失败响应：使用正确 HTTP 状态码，并返回 `{ "code": "ERROR_CODE", "message": "可展示提示" }`。
- 所有写接口需要幂等、防刷、参数校验和审计日志。

## 路线列表

`GET /api/routes`

参数：

| 字段 | 类型 | 说明 |
|---|---:|---|
| `type` | string | `hot`、`latest`、`featured`、`nearby` |
| `page` | integer | 从 1 开始 |
| `pageSize` | integer | 建议最大 50 |
| `keyword` | string | 标题、描述、起终点全文搜索 |
| `difficulty` | string | 新手、进阶、高级 |
| `latitude` | number | 附近查询中心纬度 |
| `longitude` | number | 附近查询中心经度 |
| `radius_km` | number | 搜索半径，服务端应限制最大值 |

`nearby` 必须使用地理空间索引，而不是对坐标对象做相等判断。列表项可额外返回 `distance_from_user_m`。

## 路线模型

```json
{
  "_id": "route-id",
  "title": "秦岭周末环线",
  "description": "...",
  "cover_images": [],
  "start_point": { "name": "起点", "lat": 34.1, "lng": 108.8 },
  "end_point": { "name": "终点", "lat": 34.2, "lng": 108.9 },
  "waypoints": [],
  "path": [{ "lat": 34.1, "lng": 108.8 }],
  "distance": 126.5,
  "difficulty": "进阶",
  "best_seasons": ["春", "秋"],
  "road_condition": "铺装路面",
  "scenic_spots": [],
  "creator": { "id": "user-id", "nickname": "骑友", "avatar": "https://..." },
  "stats": {
    "rating": 4.8,
    "rating_count": 20,
    "checkin_count": 38,
    "favorite_count": 51,
    "view_count": 360
  },
  "created_at": "2026-08-26T00:00:00Z"
}
```

字段只保留一个权威位置；不得同时维护顶层 `checkin_count` 和 `stats.checkin_count`。

## 新增合规接口

## 登录与用户

- `POST /api/auth/login`：用微信 `code` 换取 JWT。
- `GET /api/user/profile`：读取当前用户资料和骑行统计。
- `POST /api/user/profile`：更新昵称、头像、简介、标签和车辆。
- `GET /api/user/routes`：我的路线。
- `GET /api/user/checkins`：我的打卡。
- `GET /api/user/favorites`：我的收藏。

## 路线与互动

- `POST /api/routes`：发布路线。
- `GET /api/routes/:id`：路线详情和最近 3 条打卡。
- `GET /api/routes/:id/checkins`：某路线的公开打卡列表。
- `POST /api/checkins`：发布打卡。
- `POST /api/favorites/toggle`：切换收藏状态。
- `POST /api/upload`：上传 JPG、PNG 或 WebP 图片，最大 10MB。

### 提交反馈

`POST /api/feedback`

```json
{ "content": "反馈内容", "client": "weapp", "client_version": "1.0.0" }
```

### 举报内容

`POST /api/reports`

```json
{ "target_type": "route", "target_id": "route-id", "reason": "危险或违法路线" }
```

服务端必须保存处理状态、处理人和结果，重复举报应合并计数。

### 屏蔽用户

`POST /api/users/block`

```json
{ "target_user_id": "user-id" }
```

路线流、打卡和搜索结果均应过滤被屏蔽用户。

### 注销账号

`DELETE /api/account`

服务端应撤销 token，删除或匿名化个人资料及用户内容，并返回已处理内容摘要。依法必须保留的数据应记录保留依据和期限。

## 服务端最低安全要求

- 登录 code 只能使用一次，token 需要有效期、刷新和吊销机制。
- 图片上传校验 MIME、扩展名、大小和内容安全结果。
- 路线、打卡和反馈写接口按用户及设备限流。
- 收藏、计数和评分更新使用事务，避免重复增减。
- 精确轨迹访问进行权限校验；公开前应用隐私区域裁剪。
- 管理后台必须具备举报队列、隐藏内容、封禁用户和审计能力。
