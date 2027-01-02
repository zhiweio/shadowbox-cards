# Shadowbox · 星海闪卡馆

[进入展厅](https://cards.zhiweio.me/) · [拆开卡包](https://cards.zhiweio.me/?view=pack) · [每日挑战](https://cards.zhiweio.me/?view=match&daily=1) · [我的卡册](https://cards.zhiweio.me/?view=vault) · [工艺坊](https://cards.zhiweio.me/?view=library)

[![星海巡礼展厅](public/social-card.jpg)](https://cards.zhiweio.me/)

## 人物图册

[刊物海报 12 联典藏](https://cards.zhiweio.me/?view=prints&series=poster) · [约尔的 101 幅作品](https://cards.zhiweio.me/?view=prints&pack=yor&card=101) · [156 张泳装特典](https://cards.zhiweio.me/?view=prints&series=swim&pack=yor) · [逐组清单](production/EDITION.md) · [制作与发布流程](docs/CARD_PRODUCTION_SOP.md)

本版主展厅、卡册、人物图册和搜索共用 **27 位角色、557 张闪卡** 的目录。《原神》15 位、《绝区零》10 位，另有约尔和娜美。551 张新卡包含 **12 张刊物海报特典**（`r14a`）、156 张泳装特典，约尔共 101 张。原版仅保留星见雅 6 张，静香、铃和其余旧图均已彻底下架。

在展厅点「人物图册」，通过「查找角色」按人名、作品、卡号、标题或画法检索。点主图可放大，方向键可翻页。卡面下方可查看原画、远景、中景、人物、前景、金线和铭文。可切到「刊物海报」或「泳装特典」跨人物翻页。

## 玩法

全部 **27 位角色、557 张闪卡**（含约尔、娜美、扳机、朱鸢、伊芙琳、简·杜、星见雅，以及 15 位《原神》与 5 位《绝区零》扩展角色、12 张刊物海报特典和 156 张泳装特典）均完整支持 5 层 3D 景箱视差、11 种实时镀膜、拆包、收藏、翻牌挑战与工艺坊。

- 在展厅左右滑动、滚动或点选卡片。点中央卡进入精赏，双击或双指缩放，查看特写、卡背和评级壳。工艺坊可以为每张卡保存一种镀膜。
- 每包免费抽出三张不同的卡。当前卡包尚未集齐时，至少一张是新卡。未获得的心愿卡拥有三倍抽取权重。演示模式不计入进度。
- 翻牌挑战提供 4、6、8 对三档难度。找齐所有配对即可获得一张新卡，优先满足心愿。每日挑战按本地日期生成同一副六对牌阵，首通发奖，重玩可以刷新当日最佳步数。
- 同一张原图出现在多个套组时只计一次。六组新版的同号卡沿用旧版收藏记录，心愿与镀膜随卡保留。进度和偏好保存在当前浏览器。清除网站数据会移除记录，限制存储的环境只能保留本次会话的进度。

## 手机操作

左右滑动切卡，点中央卡查看细节。点标题可以换卡包，点放大镜可以直接搜索。下滑浏览卡册时，底部导航会收起，轻点展开后再点当前页即可回到顶部。短横屏时导航移到上方。点月亮切换夜景，也可以在设置里切换。

[日夜配色与场景说明](docs/SCENERY.md) · [手机展厅](public/screen-mobile.jpg) · [桌面展厅](public/screen-desktop.jpg)

## 快捷键

| 操作 | 快捷键 |
| --- | --- |
| 搜索卡包 | `/` 或 `⌘/Ctrl + K`，方向键选择，`Enter` 查看，`Shift + Enter` 拆包 |
| 上一包、下一包 | `[`、`]` |
| 切卡、精赏、翻面、切换展墙 | `←` / `→`、`Enter`、`F`、`G` |
| 精赏时开关放大镜、恢复缩放 | `L`、`0` |
| 拆包或翻开、再拆一包、演示 | `Space`、`R`、`P` |
| 切换日夜、音效、视差、铭文 | `T`、`M`、`2`、`X` |
| 隐藏或恢复界面、退出弹窗 | `H`、`Esc` |

## 开发

使用 Node.js 22.13 或更高版本。安装依赖后可启动 Vite 和本地 Worker。

```sh
npm ci
npm run cf-typegen
npm run dev
```

开发和预览优先读取 `assets-local/edition12/` 的新版图层与 `assets-local/v3-shadowbox/miyabi/` 的星见雅原版图层，缺少的卡图会从正式站按需读取。无须为本地调试上传素材。交互卡首屏使用 CSS 分层卡面，打开精赏、拆包或工艺坊时再加载 Three.js。软件渲染或 WebGL 不可用时提供平面预览。

### 验证

```sh
npm test
npm run check
npm run build
npx --no-install wrangler deploy --dry-run
npm run preview
```

测试覆盖真实卡包的抽取保底、跨套组去重、存储降级、翻牌计分、每日奖励和每张卡的精赏直链。检查发布版本时还要在桌面和手机视口验证正反面、触控、领奖和刷新后的状态。

### 增加卡组

1. 按[制作流程](docs/CARD_PRODUCTION_SOP.md)复核卡位并生成[图册索引](src/lib/printIndex.json)与 3D 主题元数据，分别核对展厅、拆包、工艺坊、卡册、人物图册和搜索。
2. 为每张卡提供 `far`、`mid`、`near`、`fore`、`lineart`、`text` 和 `full` 七份 WebP。换图时使用新文件名，保留旧收藏键的隐式映射。生产资源中不得引用已下架的旧图路径。
3. 如需批量上传新版图层，用 `ASSETS_DIR=assets-local/edition12 npm run r2:upload`。清单由 `scripts/publish-prints.mjs` 单独校验并更新。更新首页主卡时同步更新[场景和分享预览](docs/SCENERY.md)。

## 发布

[Worker](worker/index.ts) 通过 `ASSETS` 提供 Vite 产物，通过 `CARD_ASSETS` 从 R2 存储桶 `shadowbox-cards-assets` 读取卡图。域名和现有绑定由 Cloudflare 管理。

推送到 `main` 时，GitHub Actions 运行测试、构建和 Wrangler 预检。仓库配置了 `CLOUDFLARE_API_TOKEN` 和 `CLOUDFLARE_ACCOUNT_ID` 时才会自动部署。缺少凭据时，推送检查会发出警告并跳过部署，手动触发的发布会报错。

本地已登录 Wrangler 并具有对应 Worker 权限时，可运行 `npm run deploy`。发布后检查[正式域名](https://cards.zhiweio.me/)、[Workers 子域名](https://shadowbox-cards.zhiweio.workers.dev/)及[健康检查](https://cards.zhiweio.me/api/health)，并验证至少一张卡图可从 R2 加载。
