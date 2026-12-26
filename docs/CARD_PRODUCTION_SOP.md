# Shadowbox 人物闪卡制作与发布 SOP

每位女性角色先设计 **12 个不同场景和媒材**。每幅作品留存独立提示词、原始 PNG、七联校样和校验记录。交付 840 × 1176 的全图、远景、中景、人物、前景、金线和铭文，共 7 个 WebP 文件。计划、出图、分层、复核、发布分开统计。

本期按 [原神分级](../production/rosters/age-genshin.md)、[绝区零分级](../production/rosters/age-zenless.md) 和[其他三位](../production/rosters/classics.json)筛选。名册保留每个稳定 ID 和来源，同一人的不同形态合并，已有角色不重复计数。收录口径见[原神名册](../production/rosters/genshin.md)和[绝区零名册](../production/rosters/zenless.md)。普通剧情 NPC 不在范围内。卡名、服饰和小故事属于同人创作。

**展示目标为 28 位角色、352 张闪卡。** 主展厅、卡册、人物图册和搜索需覆盖同一份完整目录。《原神》15 位 185 张，《绝区零》10 位 122 张，另有约尔、娜美和静香 3 位 45 张。原版仅保留星见雅 6 张，铃和其余旧图下架。下表单独统计新制批次，星见雅仍在暂缓制作名单内。

| 名册 | 登记 | 新制收录 | 停笔未开工 | 暂缓制作 | 排除 | 新卡数 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 原神 | 87 | 15 | 11 | 48 | 13 | 185 |
| 绝区零 | 55 | 9 | 6 | 37 | 3 | 116 |
| 娜美、约尔、20 岁的静香 | 3 | 3 | 0 | 0 | 0 | 45 |
| 合计 | 145 | 27 | 17 | 85 | 16 | 346 |

**本期已停笔。** 已开工的 27 组各含一张泳装特典，约尔另有六幅加绘，共 19 张。348 幅候选中两幅原画存在肢体问题，最终收录 346 幅新作、2,422 个 WebP。计入星见雅的 42 个原版文件后，完整目录应有 2,464 个 WebP。逐组明细和缺号原因见[交付清单](../production/EDITION.md)。后续工作限于分层、校验和发布，禁止自动补画、换色凑数或改号填空。

本期授权制作范围由 `adult` 与[特典名单](../production/specials.json)的交集决定。其余 17 组仅保留原分镜。`standard` 暂缓制作，`exclude` 排除。两者均不生成图片、处理图层或发布新版本。游戏角色没有公开确切岁数时以名册中的理由为准，不能将创作分级当作官方年龄。若成图人物外观偏幼，停下复核。静香采用未来篇 20 岁的大学音乐人形象，围绕小提琴和演出生活创作。

## 一、建立角色档案与十二个选题

先查原作的中文名、英文名、角色身份和外观。确定永久的 `id`、题签 `seal` 和主色 `accent`。将瞳色、脸型、发型、渐变、发卡、兽耳、尾巴、义肢等写入 `dna`，将角色独有的场所、道具和光色写入 `motif`。验收时回看这些特征。眼罩、面具与非人类特征按原作保留。

- 明确成年的角色根据设定做时装设计。用合体剪裁、衣料受力、膝踝转折与落脚点表现自然的身体线条。黑丝的透光、珍珠白的反光和丝缎折光应有区别。脸部保持清晰，视线有落点。
- 每一幅先构思人物正在做的事，写出道具在哪只手、重心在哪只脚、光从哪里来、构图中何处留白。手臂应能从肩部追到手腕，靠近裙摆或衣袖的手仍要辨明指尖。紧邻身体的道具留出易分割的轮廓。
- 换媒材时同时改变造型、边缘处理、环境、动作、光源和服装结构。避免用同一张原稿裁切、换色或换背景填充卡位。

### 十二个独立场景

在[分镜目录](../production/directions/)为每位角色建立一份 JSON。每个卡号保存中文题名、英文题名、技法编号、这张画独有的详细描述。使用[绘制方法库](../production/techniques.json)的 96 种工艺，或保留本次制作中已选定的独立全文稿。全文稿标记为 `original`，实际提示词在 [prompts](../production/prompts/)。只保留该卡位的一种提示词来源。示例可对读[娜美的十二种情境](../production/directions/nami.json)与[静香的单张全文稿](../production/prompts/shizuka/12.txt)。

基础卡位 `01–12` 每三张依次为 SR、SSR、CHASE。泳装特典固定为 `13`，稀有度为 CHASE。约尔加绘使用 `14–19`，从 SR 重新轮转。[印刷设置](../production/styles.mjs)保留各工艺使用的箔面和色彩配置。卡号不规定服装、场景或镜头。图册从每个人的实际分镜读取媒材，同一人物各卡位的媒材和中英文标题分别查重。

- 先确定这幅画的事件和情绪变化，再决定姿态。用脸部特征、饰物、表情和衣料表现角色。成年时装可用心形低领、斜裁、结构胸衣、开衩、提花或带暗纹的薄丝袜。袜面应随腿部转折有合理的光泽与张力，鞋底应贴合落脚面。
- 每组对照十二宫格检查。连续出现相同的站姿、楼梯、栏杆、举手角度或配色时，改换动作和空间关系。跨人物再查同号卡，避免把同一场景逐个换脸。
- 全组题名查重。长英文标题须在铭文层实际查看排版。整份提示词包括身份特征、动作因果、光影与材质表现、前后景以及印刷留白。改画后同步更新题名、分镜、提示词和轮廓，旧图另存。

## 二、使用内置 GPT Image 逐张绘制

本批次只用会话内置 GPT Image，逐条提交独立提示词，不调用外部服务或计费 API。工具没有提供型号、质量或推理档位选择时，如实记录。限额出现后立即告知用户，保存未完成卡号及工具返回的恢复时间。停笔后不再提交任何卡位。

在仓库根目录编译本期选中的组。编译只写本机分镜和工单，不触发生图。

```bash
node scripts/plan-prints.mjs nami gi-raiden-shogun
node scripts/plan-prints.mjs
```

按 `assets-local/specs/<id>.json` 的 `cards[].slot` 顺序逐一读取 `assets-local/edition12-prompts/<id>/<slot>.txt`。只认工单列出的卡位，目录可能仍有旧稿。每份定稿要能独立说明角色、叙事、服装、绘制技法、光源、空间层次和验收限制。提交前检查动作与姿势能否同时成立、人物是否只有一套手脚，以及标志物是否重复。重绘时先保存旧稿和旧提示词，再改源文件、重新编译并逐字使用新稿。已通过复核的提示词不得事后改写。

1. 以 2:3 竖幅、全身、叙事镜位、全出血为起点。头饰上方和鞋尖下方分别预留约一成画高，避免裁到高耸的耳朵或贴地的长裙。禁止图内标题、签名、边框、水印和乱码。
2. 保持白平衡清洁，亮部不溢出。人物背后留相对安静的天际，建筑与栏杆在中景。尖锐小物置于最外角和边缘，避开人物面部、手脚及关键道具。
3. 将所选原始 PNG 无损保存为 `assets-local/edition12-raw/<id>/V3-<slot>.png`。保留生成工具的原文件路径。不要使用旧批次目录中同名的图片。
4. 对照全组及单张原尺寸核验脸、发饰、瞳色、手指、鞋跟、肢体连接、道具结构和同人辨识度。确认十二种媒材肉眼可辨，检查镜片是否成对、剑鞘是否重复、伞柄或乐器是否穿手。不能靠分层修复的原画登记到 [withheld.json](../production/withheld.json)，注明停笔或退稿原因，从所有发布产物中剔除。

## 三、本地分层及逐张校对

具体模型、环境、坐标与补救参数见 [分层手册](SHADOWBOX_LAYERS.md)。原图至少 840 × 1176，优先保留 1024 × 1536 或更高的原生分辨率。管线使用 Apple Vision、isnet-anime、Depth Anything V2 与 LaMa。后期负责切片、补全背景、压印线稿与排版。

```bash
python3 -u scripts/process_shadowbox_v3.py \
  --spec assets-local/specs/nami.json assets-local/specs/gi-raiden-shogun.json \
  --raw-root assets-local/edition12-raw \
  --out-root assets-local/edition12 \
  --qa-root assets-local/edition12-qa \
  --fit-cache assets-local/edition12-preview \
  --version-tag r12b --available --resume
```

多个组共享一次模型加载。原画未齐时 `--available` 会跳过缺图，仅用于中途生产。中断后同命令继续。限定重作位置可加 `--only 04,09`。先在 [取景与轮廓目录](../production/frames/) 的 `<id>.json` 内按两位卡号写入修正，再重跑该组的 `plan-prints.mjs` 和分层命令。修改渲染脚本会使既有校验记录失效，需要重新校验和构建。

逐张打开 `assets-local/edition12-qa/<id>/qa_card_<slot>_r12b.jpg`。七栏依次检查以下内容。

| 栏 | 输出 | 验收与修正 |
| --- | --- | --- |
| 原图 | full | 整幅四边连续，头饰鞋跟在铭文内侧。用 fit、artHeight 和 heroBottom 控制出血及倒影。 |
| 远景 | far | 人物移除区域无明显残影、大片黑斑、重复肢体或突兀接缝。 |
| 中景 | mid | 建筑和地面有支撑关系，视差不会揭露多余的五官或断手。 |
| 人物 | near | 审查发梢、双手、鞋底、细带、尾巴和手持物。可切换 heroMask 或用 heroInclude、heroExclude 微调轮廓。 |
| 前景 | fore | 花叶等独立元素靠外缘，不横穿面部或与主体重叠。过碎时用 foreContours 补选，必要时 replaceFore。 |
| 金线 | lineart | 五官不过曝，衣褶、发丝、饰边清晰。人脸误检时用 closeupCrop 同步校正保护区域。 |
| 铭文 | text | 中英文标题、卡号、稀有度齐全，无截字或覆盖眼睛、鞋尖。核实两种主题下的实际合成。 |

人物面积、前景面积和人脸检测是排查线索。大披风、细长画姿与遮眼角色须结合原画判断。看完每张校样、修正问题且全组复核通过后，方可执行 `review`。此命令还会用 `--verify` 检查原画、脚本、参数、图层、校样、清单和目录片段的一致性，并记录原画摘要以防重复。

```bash
node scripts/stage-prints.mjs review r12b nami gi-raiden-shogun
node scripts/stage-prints.mjs stage r12b $(node -p "Object.keys(require('./production/specials.json')).join(' ')")
node scripts/print-index.mjs
```

## 四、接入与构建

- `production/reviews/<id>.json` 只记录通过的实际卡位。原图、提示词定稿、版本与分层摘要须匹配。每次 `stage` 都会重新生成 `assets-local/print12/delta.json`，因此一次列全本次要发布的组。
- 新版索引 `src/lib/printIndex.json` 提供已验收的卡位、题名与技法。将原版星见雅 01–06 加入展示目录，在主展厅、卡册、人物图册和搜索分别核对 28 位、352 张。计数按人物 ID 和实际卡号去重，缺号保持空缺，特典不再重复计数。
- 全部 28 位角色、352 张闪卡（含原有七组新版 97 张、新增《原神》15 位与《绝区零》5 位共 249 张、原版星见雅 6 张，以及 27 张泳装特典合集）均使用七层 WebP 接入完整 5 层 3D 景箱、视差、11 种实时镀膜、拆包、翻牌挑战、收藏卡册与工艺坊。
- 同号新卡通过隐式映射继承原收藏键。用旧版浏览器记录核对收藏、心愿与镀膜，确认不会重复计数或请求旧图。铃不再展示，不把其记录转给其他角色。检查生产资源、卡图清单、封面、预加载与默认回退，移除已下架的旧图路径。
- 进入 `/?view=prints` 核对约尔《黑天鹅的来信》。进入 `/?view=prints&series=swim` 核对 27 张泳装特典。用 `/?view=prints&pack=gi-raiden-shogun&card=06` 和 `/?view=prints&pack=miyabi&card=01` 分别核对新增人物与保留原版的直达链接。检查按人名、卡名、编号、画法和作品搜索，以及图层切换、放大、键盘翻页和移动端触控。
- 提交可复现的名册、提示词源、修正数据、复核凭据、代码和测试。原画、模型、临时文件、密钥与构建产物均留在 Git 之外。

```bash
npm test
python3 -B -m unittest discover -s tests -p 'test_shadowbox_layers.py' -v
npm run check
npm run build
npx --no-install wrangler deploy --dry-run
```

确认 `dist/client/` 与 `dist/worker/index.js` 有效。使用浏览器实测首页、卡册、详情、手机与桌面图册、搜索、错误输入和链接直达。开发服务器读取本地资源，线上必需另行验证。

## 五、上传、发布与回读

生产站为 [cards.zhiweio.me](https://cards.zhiweio.me)，Worker 为 `shadowbox-cards`，R2 桶为 `shadowbox-cards-assets`。正式绑定、路由与可观测性以 [wrangler.jsonc](../wrangler.jsonc) 为准。

**已发布路径不可覆盖，且资源版本严格按 `(角色 ID, 卡号)` 管理。** 边缘缓存对 WebP 保留一年且移除查询参数。增量发布只上传新增/变更卡位的七层 WebP，保留卡的原版本与原路径原样留存，禁止整包覆盖或重新打版本。回滚快照与本次生产资源分开保管。

1. 读取线上清单（强 ETag）与 Worker 最新部署，保留版本号和快照。运行 `node scripts/publish-prints.mjs prepare <version>`，按 `(角色 ID, 卡号)` 增量合并清单，只把新增卡位写入上传队列。
2. **先上传并核验新对象**：部署一次性上传器后执行 `node scripts/publish-prints.mjs upload`，逐文件核对 `RIFF/WEBP`、对象大小、类型和 `X-Content-SHA256`。此时**不切换公开清单**。不要将含 QA、调试记录或陈旧文件的目录整树上传。
3. **再启用兼容新旧路径的 Worker / 静态索引**：发布 Worker Static Assets 与 Worker（`npm run deploy`）。沿用 `ASSETS` 和 `CARD_ASSETS` 绑定、SPA 回退、`run_worker_first` 路径与观测配置。保留 `secret_text` 绑定，切勿粘贴或打印令牌。
4. **先探活旧路径与新路径，再切换公开清单**：执行 `node scripts/publish-prints.mjs probe`，在同一套线上 Worker 与静态索引下实测保留旧卡（如约尔 01 七条 `r12b` 路径、静香 13、星见雅原版）与新增卡（如约尔 40、100 七条新路径）均返回 `200 image/webp immutable`；探活通过后再执行 `node scripts/publish-prints.mjs merge`，以强 ETag 条件写入公开清单并读回校验。完成或异常终止时立即销毁临时上传器并移除本地 `sync.json`。
5. **上线后全量回读与实机复核**：执行 `node scripts/publish-prints.mjs audit` 核对 `/api/health`、`/api/manifest`、全部新增 WebP 的哈希/类型/缓存头以及保留旧卡七层图片可达性。在真实浏览器复核主展厅、人物图册、泳装合集（按 `(角色, 卡号)` 直达与上下张翻页）、旧收藏映射与明暗主题。
6. **提交与回滚核验**：核实工作区与提交范围，提交源码并推送目标分支。回滚时须同时回滚 Worker 版本与按强 ETag 恢复 R2 清单，随后执行 `node scripts/publish-prints.mjs verify-live <rollback-manifest.json>` 实测清单与七层图片实际返回 `200 image/webp`，**不得把 `/api/manifest` 返回 200 当作图片可访问的证明**。

### 一次性 R2 上传器

运行 `node scripts/publish-prints.mjs prepare <version>`。它在已忽略的 `assets-local/print12/` 保存增量合并后的清单、旧版快照与两小时有效的会话文件。只向独立临时 Worker 传递 `sync.json` 中的 `env` 字段，不输出 `token`。用 `name` 作为临时脚本名、[print-sync-worker.mjs](../scripts/print-sync-worker.mjs) 作为模块入口，绑定同一个 `CARD_ASSETS`，只开启该临时脚本的 workers.dev 子域名。

```bash
node scripts/publish-prints.mjs upload
npm run deploy
node scripts/publish-prints.mjs probe
node scripts/publish-prints.mjs merge
```

只允许写入本次增量名单、版本和卡位组合中的 WebP。已有同名对象须内容一致，且增量合并拒绝为保留卡位重新打版本。`merge` 强制校验上传凭据与新旧路径探活凭据均已落盘，读取时核对上一版强 ETag，写入后再读回。完成或异常终止时关闭子域并删除该临时 Worker，确认已删除后移除本地 `sync.json`。保留不含密钥的快照与核对记录，随后执行 `node scripts/publish-prints.mjs audit`。
