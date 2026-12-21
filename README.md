# 新能源重卡获客智能体（微信小程序）

一个开箱即用的微信小程序：展示新能源重卡车型、上传实拍图片 / 视频、AI 选车顾问在线答疑、访客留资、线索管理。

> 品牌名「绿途新能源重卡」、车型参数和价格都是示例数据，改 `app/utils/trucks.js` 一个文件即可换成您自己的。

## 页面与功能

| 页面 | 路径 | 能做什么 |
|---|---|---|
| 首页 | `pages/index/index` | 品牌首屏、算一笔账、推荐车型、实拍现场（图片 / 视频）、免费获取方案 |
| 车型 | `pages/catalog/catalog` | 按类别筛选（牵引车 / 自卸车 / 换电 / 增程），查看参考价 |
| 车型详情 | `pages/truck/truck` | 核心参数、卖点、适合工况，一键问顾问或获取底价 |
| AI 顾问 | `pages/advisor/advisor` | 对话式选车顾问：续航、补能、省钱测算、价格、政策、质保、按线路推荐 |
| 获取方案 | `pages/lead/lead` | 留资表单（称呼、手机号、意向车型、需求），提交成功页 |
| 工作台 | `pages/me/me` | 线索数 / 素材数 / 车型数，常用功能入口 |
| 上传素材 | `pages/upload/upload` | 从相册或相机选图片 / 视频（一次最多 9 个），首页实时展示 |
| 客户线索 | `pages/leads/leads` | 查看、复制电话、删除访客留下的线索 |

## 目录结构

```
app/                    小程序源码（miniprogramRoot）
  app.js / app.json / app.wxss
  assets/tab/           tabBar 图标（由 scripts/make_icons.py 生成）
  utils/
    trucks.js           品牌与车型资料（改这里）
    advisor.js          选车顾问问答引擎（改这里）
    store.js            数据层：线索 / 素材 / 聊天记录
    media.js            选素材、保存到本机
    format.js           时间格式化
  pages/                8 个页面
scripts/
  make_icons.py         重新生成 tabBar 图标（需要 Pillow）
  check_project.py      工程静态自检（JSON / 页面 / 引用 / WXML 写法）
  test_logic.js         顾问问答与数据层的逻辑测试
```

## 怎么用

1. 在 WorkBuddy 里点开小程序应用卡片，直接预览和试用。
2. 要发给客户：打开预览后点右上角「分享 / Share」，选择「试用小程序」或「绑定已有小程序」，按面板提示完成发布。
3. 想用微信开发者工具：把 `app` 目录导入开发者工具即可（`app/project.config.json` 已配好）。

## 改成您自己的内容

- **品牌名、标语**：`app/utils/trucks.js` 顶部的 `BRAND`。
- **车型、参数、价格、封面颜色**：`app/utils/trucks.js` 的 `TRUCKS`，每款车一条，改完所有页面自动生效。
- **AI 顾问话术**：`app/utils/advisor.js`，每条规则有 `keywords`（命中词）和 `reply`（回答文案），可以照着加新话题。
- **首页大标题、卖点**：`app/pages/index/index.wxml`。

## 数据说明（重要）

当前是**本机版**（不联网）：

- 客户线索、聊天记录保存在这台手机的微信本地存储；
- 上传的实拍图片 / 视频保存在小程序的本机用户目录，重启后仍在，但只在这台手机上可见；
- 换手机、删除小程序后会丢失，也不会同步到别的设备。

原因：开通云端服务的确认窗口被关闭了，本次先按本机版交付。数据读写都收敛在 `app/utils/store.js` 和 `app/utils/media.js`，以后要升级「云端版」（多设备同步、云端备份、真实大模型对话）只需要替换这两个文件的实现，页面不用动。

其他已知边界：

- 单个素材限制：图片 ≤ 10MB，视频 ≤ 50MB（最长 60 秒），超出会跳过并提示；
- AI 顾问目前是本地知识库问答（关键词匹配 + 车型数据），不是联网大模型；
- 顾问提到的话术数字（省多少钱、质保年限等）都是示例，请按实际政策与报价修改。

## 开发者命令

```bash
python scripts/check_project.py   # 工程自检
node scripts/test_logic.js        # 顾问问答 + 数据层测试
python scripts/make_icons.py      # 重新生成 tabBar 图标
```

## 推送到 GitHub

```bash
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```
