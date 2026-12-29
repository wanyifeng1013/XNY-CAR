# 新能源重卡获客小程序（小程序 + Node.js + SQLite + Vue 3 管理后台）

这是一个原生微信小程序，包含车型展示与筛选、AI 选车顾问、客户线索、图片/视频素材上传和工作台统计。

当前版本不再把业务数据放在 `wx.storage` 中，而是使用：

- 小程序前端：原生 WXML / WXSS / JavaScript，目录为 `app/`
- 后端 API：Node.js 原生 HTTP 服务，目录为 `server/`
- 数据库：SQLite，文件位于 `server/data/evt.sqlite`，首次启动自动建表并导入 5 款车型
- 上传目录：`server/uploads/`，数据库保存素材元数据和访问地址
- Vue 3 管理后台：目录为 `admin/`，编辑内容直接写入同一数据库

## 快速启动

需要 Node.js 22.5 或更高版本。本项目后端没有第三方 npm 依赖，不需要先执行 `npm install`。

```powershell
cd server
node src/index.js
```

看到“新能源重卡 API 已启动”后，访问：

```text
http://127.0.0.1:3000/api/health
```

返回 `"database":"connected"` 表示数据库连接正常。开发时可以改用自动重启：

```powershell
cd server
node --watch src/index.js
```

再开一个终端启动 Vue 3 管理后台：

```powershell
cd admin
npm install
npm run dev
```

访问 `http://127.0.0.1:5173`。

同一 Wi-Fi 下，手机可直接打开当前电脑的局域网地址（IP 变化时以电脑实际 WLAN IP 为准）：

```text
http://192.168.1.22:5173
```

默认管理员账号：

```text
账号：admin
密码：EvTruck@2026
```

上线前复制 `server/.env.example` 为 `server/.env` 并修改管理员密码。管理后台的 Vite 开发服务已经把 `/api` 和 `/uploads` 代理到 `http://127.0.0.1:3000`。

## 导入微信开发者工具

1. 保持后端服务运行。
2. 打开微信开发者工具，选择“导入项目”。
3. 项目目录选择 `D:\开发\新能源重卡\app`，不要选择仓库根目录。
4. AppID 使用 `app/project.config.json` 中已有的 `wxf6e5e809167828ed`，也可以换成你自己的 AppID。
5. 本项目已把本地联调选项 `urlCheck` 设为 `false`，开发者工具会允许访问 `http://127.0.0.1:3000`。

也可以通过命令行导入：

```powershell
& 'C:\Program Files (x86)\Tencent\微信web开发者工具\cli.bat' open --project 'D:\开发\新能源重卡\app'
```

若换端口或服务地址，只需修改 `app/config.js` 中的 `API_BASE_URL`。

## 已接通的功能

| 功能 | 前端页面 | 后端接口 | 数据表 |
| --- | --- | --- | --- |
| 车型列表与详情 | 首页、车型、车型详情、获取方案 | `GET /api/trucks`、`GET /api/trucks/:id` | `trucks` |
| 客户线索 | 获取方案、客户线索 | `GET/POST/DELETE /api/leads` | `leads` |
| 实拍图片/视频 | 首页、上传素材、工作台 | `GET/POST/DELETE /api/media` | `media` |
| 视频封面 | 上传素材 | `POST /api/media/:id/poster` | `media` |
| AI 顾问聊天记录 | AI 顾问 | `GET/PUT /api/chat` | `chat_messages` |
| 工作台统计 | 工作台 | 上述列表与车型接口 | 全部业务表 |
| 管理后台 | `http://127.0.0.1:5173` | `/api/admin/*`，需要管理员登录 | 全部业务表 |

管理后台包含：

- 数据概览：线索、车型、素材、对话数量和最新客户动态
- 车型管理：新增、编辑、删除、排序、卖点与配色
- 客户线索：搜索、状态筛选、跟进状态、备注和删除
- 实拍素材：批量上传图片/视频、预览和删除
- AI 对话：查看当前顾问聊天记录并清空
- 首页配置：品牌、首屏标题、数据标签、测算卡片和优势列表

后台保存后，小程序重新进入对应页面即可读取数据库中的最新内容，无需重新发布前端。车型同步覆盖首页、车型库、车型详情、获取方案和顾问问答；品牌及首页文案同步到首页、工作台和获取方案页面。

## 客户与商家权限

- 客户小程序只包含首页、车型、车型详情、AI 顾问和获取方案 5 个页面。
- 客户不能进入工作台、线索列表或素材上传；这些页面已从小程序路由移除，并通过 `packOptions.ignore` 排除出小程序包。
- 客户公开接口只允许读取车型、首页配置和商家发布的素材，提交留资，以及读写当前设备自己的顾问会话。
- 线索列表、状态备注、素材上传删除、车型编辑、首页配置和全量对话只能通过管理员登录后的 `/api/admin/*` 访问。
- 每个小程序设备会生成独立客户会话 ID，不同客户之间不会看到彼此的顾问聊天记录；商家后台可以按客户会话查看。
- 商家后台已适配手机宽度：底部导航、单列表单、横向可滚动数据表和本地相册视频上传。视频单文件上限 50MB，图片上限 10MB。

AI 选车回答规则仍在 `app/utils/advisor.js` 中运行，但对话记录会保存到后端数据库。这样现阶段无需大模型密钥也能完整演示；以后接真实大模型时可把规则替换成后端模型调用。

## 目录结构

```text
app/                         微信小程序
  config.js                  后端地址
  utils/api.js               wx.request / wx.uploadFile 封装
  utils/store.js             线索、素材、聊天的异步数据层
  pages/                     8 个页面
admin/                       Vue 3 + Vite 管理后台
  src/views/                 概览、车型、线索、素材、对话、首页配置
  src/api.js                 管理员令牌与请求封装
server/
  src/app.js                 API 路由、上传、静态文件
  src/database.js            SQLite 建表、初始化与查询
  src/index.js               服务入口
  test/api.test.js           API 闭环测试
docs/
  参考项目.md                三个 GitHub 参考项目
  真机测试与验收.md           真机扫码、体验版和逐项验收清单
```

## 数据与接口说明

数据库会自动创建以下表：

- `trucks`：车型、参数、卖点和排序
- `leads`：客户称呼、手机号、意向车、需求、来源、时间
- `media`：图片/视频地址、视频封面、标题、大小、时间
- `chat_messages`：客户会话标识、角色、消息内容、快捷追问、时间
- `site_settings`：品牌和首页配置
- `admin_sessions`：管理员登录会话，数据库只保存令牌哈希

运行后端测试：

```powershell
cd server
node --test
```

运行 Vue 3 管理后台生产构建：

```powershell
cd admin
npm run build
```

运行小程序与真实后端的数据层联调测试：

```powershell
node scripts\test_frontend_api.js
```

真机扫码前运行当前局域网真实链路预检：

```powershell
node scripts\test_real_device_preflight.js
```

运行顾问逻辑和小程序静态检查：

```powershell
node scripts\test_logic.js
python scripts\check_project.py
```

## 真机与上线注意事项

- 开发者工具本机联调使用 `127.0.0.1`。真机需要把 `app/config.js` 的地址改成电脑局域网 IP，例如 `http://192.168.1.10:3000`，并确保手机与电脑在同一网络。
- 正式发布必须部署到 HTTPS 域名，并在微信公众平台配置 `request`、`uploadFile`、`downloadFile` 合法域名，同时把 `urlCheck` 恢复为 `true`。
- 若命令行导入开发者工具时提示“服务端口已关闭”，在工具中打开“设置 → 安全设置 → 服务端口”，把它开启后再执行上面的命令行导入即可。
- SQLite 适合本机演示和单机部署。并发较高的生产环境可保持 API 不变，将 `server/src/database.js` 替换为 MySQL/PostgreSQL 实现。
- 管理后台已经使用登录会话保护 `/api/admin/*`。小程序端原有的线索查看和删除接口仍用于当前演示流程；公开上线前应把小程序工作台改为微信登录 + 管理员角色校验，并对手机号加密、接口限流并记录操作日志。
