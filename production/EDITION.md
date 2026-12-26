# 人物图册 · r13a

主展厅、卡册、人物图册、泳装合集和搜索统一读取同一份目录，目标目录共 **28 位角色、558 张闪卡**（由实时旧清单 352 张与本期 `r13a` 新增 206 张并集构成）。《原神》15 位 260 张，《绝区零》10 位 167 张，约尔 100 张，娜美 18 张，静香 13 张。下表列出本版收录范围，上线情况以发布后回读为准。

| 范围 | 人物 | 卡数 | WebP | 用途 |
| --- | ---: | ---: | ---: | --- |
| 原有七组新版（含约尔 100 卡） | 7 | 203 | 1,421 | 完整 3D 景箱、拆包、收藏与工艺坊 |
| 扩展角色（原神 15 + 绝区零 5） | 20 | 349 | 2,443 | 完整 3D 景箱、拆包、收藏与工艺坊 |
| 原版星见雅 | 1 | 6 | 42 | 完整 3D 景箱、拆包、收藏与工艺坊 |
| 合计 | 28 | 558 | 3,906 | 全站展厅、拆包、卡册、挑战与工艺坊通用 |

本期 `r13a` 为增量版本，新增 **206 张（1,442 份 WebP）**：包含约尔高定 20–39、45–100 共 76 张，以及 26 位成年角色的新版泳装 130 张（约尔 40–44 与其余 25 位角色各 14–18）。约尔原有 01–19、各角色原有 `r12b` 01–13（含静香 13 张）、原版星见雅 01–06 均原样保留，不重复渲染或覆盖旧资源键。泳装合集基于显式分类元数据汇总，共 **157 张**（26 位成年角色各 6 张 + 静香原版 13 号 1 张）。编号始终对应稳定卡号键，图册翻页计数仅表示阅读位置。静香采用未来篇 20 岁的音乐人设定。

全部 558 张卡均接入完整 5 层 3D 景箱、实时镀膜、拆包、翻牌挑战与工艺坊。七组新版同号旧卡通过 `collectionKey` 隐式映射继承原收藏、心愿和镀膜。铃旧版下架，生产资源不得引用已下架的旧图路径。

原画、校样及模型缓存在本机，仓库保存[分镜](directions/)、[特典](specials.json)、[提示词](prompts/)、[分层轮廓](frames/)、[复核摘要](reviews/)和[缺号原因](withheld.json)。

## 收录与缺号

| 作品 | 人物 | 张数 | 泳装特典 | 未收录卡位 |
| --- | --- | ---: | --- | --- |
| 间谍过家家 | [约尔](https://cards.zhiweio.me/?view=prints&pack=yor&card=100) | 100 | [13, 40–44（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=yor) | — |
| 海贼王 | [娜美](https://cards.zhiweio.me/?view=prints&pack=nami&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=nami) | — |
| 哆啦A梦 | [静香](https://cards.zhiweio.me/?view=prints&pack=shizuka&card=01) | 13 | [13（共 1 张，未动）](https://cards.zhiweio.me/?view=prints&series=swim&pack=shizuka) | — |
| 绝区零 | [扳机](https://cards.zhiweio.me/?view=prints&pack=trigger&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=trigger) | — |
| 绝区零 | [朱鸢](https://cards.zhiweio.me/?view=prints&pack=zhuyuan&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=zhuyuan) | — |
| 绝区零 | [伊芙琳](https://cards.zhiweio.me/?view=prints&pack=evelyn&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=evelyn) | — |
| 绝区零 | [简·杜](https://cards.zhiweio.me/?view=prints&pack=janedoe&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=janedoe) | — |
| 绝区零 | [星见雅（原版）](https://cards.zhiweio.me/?view=prints&pack=miyabi&card=01) | 6 | — | — |
| 绝区零 | [格莉丝](https://cards.zhiweio.me/?view=prints&pack=zzz-grace&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=zzz-grace) | — |
| 绝区零 | [丽娜](https://cards.zhiweio.me/?view=prints&pack=zzz-rina&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=zzz-rina) | — |
| 绝区零 | [月城柳](https://cards.zhiweio.me/?view=prints&pack=zzz-yanagi&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=zzz-yanagi) | — |
| 绝区零 | [波可娜](https://cards.zhiweio.me/?view=prints&pack=zzz-pulchra&card=01) | 17 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=zzz-pulchra) | 05 多余的手 |
| 绝区零 | [仪玄](https://cards.zhiweio.me/?view=prints&pack=zzz-yixuan&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=zzz-yixuan) | — |
| 原神 | [安娜丝塔夏](https://cards.zhiweio.me/?view=prints&pack=gi-anastasya&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=gi-anastasya) | — |
| 原神 | [达妮卡](https://cards.zhiweio.me/?view=prints&pack=gi-danica&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=gi-danica) | — |
| 原神 | [尼可](https://cards.zhiweio.me/?view=prints&pack=gi-nicole&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=gi-nicole) | — |
| 原神 | [兹白](https://cards.zhiweio.me/?view=prints&pack=gi-zibai&card=01) | 17 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=gi-zibai) | 09 手臂衔接异常 |
| 原神 | [奈芙尔](https://cards.zhiweio.me/?view=prints&pack=gi-nefer&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=gi-nefer) | — |
| 原神 | [菈乌玛](https://cards.zhiweio.me/?view=prints&pack=gi-lauma&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=gi-lauma) | — |
| 原神 | [玛薇卡](https://cards.zhiweio.me/?view=prints&pack=gi-mavuika&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=gi-mavuika) | — |
| 原神 | [恰斯卡](https://cards.zhiweio.me/?view=prints&pack=gi-chasca&card=01) | 12 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=gi-chasca) | 07–12 停笔 |
| 原神 | [希诺宁](https://cards.zhiweio.me/?view=prints&pack=gi-xilonen&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=gi-xilonen) | — |
| 原神 | [克洛琳德](https://cards.zhiweio.me/?view=prints&pack=gi-clorinde&card=01) | 15 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=gi-clorinde) | 10–12 停笔 |
| 原神 | [迪希雅](https://cards.zhiweio.me/?view=prints&pack=gi-dehya&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=gi-dehya) | — |
| 原神 | [夜兰](https://cards.zhiweio.me/?view=prints&pack=gi-yelan&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=gi-yelan) | — |
| 原神 | [八重神子](https://cards.zhiweio.me/?view=prints&pack=gi-yae-miko&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=gi-yae-miko) | — |
| 原神 | [雷电将军](https://cards.zhiweio.me/?view=prints&pack=gi-raiden-shogun&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=gi-raiden-shogun) | — |
| 原神 | [琴](https://cards.zhiweio.me/?view=prints&pack=gi-jean&card=01) | 18 | [13–18（共 6 张）](https://cards.zhiweio.me/?view=prints&series=swim&pack=gi-jean) | — |

## 约尔加绘

- 14–19 沿用 `r12b` 原版加绘（[14 《误点的夜车》](https://cards.zhiweio.me/?view=prints&pack=yor&card=14) 至 [19 《荆棘与引力》](https://cards.zhiweio.me/?view=prints&pack=yor&card=19)）
- 20–39、45–100 新增 76 张 `r13a` 高定卡（含三位数典藏收官 [100 《终刻荆棘》](https://cards.zhiweio.me/?view=prints&pack=yor&card=100)）
- 40–44 新增 5 张 `r13a` 泳装特典，与 13 号一并纳入泳装合集（共 6 张）

## 停笔名单

《原神》未开工的成年候选有阿蕾奇诺、闲云、娜维娅、坎蒂丝、申鹤、九条裟罗、优菈、罗莎莉亚、北斗、丽莎、凝光。

《绝区零》未开工的成年候选有普罗米娅、维琳娜、希格莉德、艾尔妲·挽昼、卡芙卡、塞西莉亚。

另有[原神 48 组](rosters/age-genshin.md)和[绝区零 37 组](rosters/age-zenless.md)暂缓制作，均无本期新卡。铃与星见雅都在暂缓名单中，只有星见雅的原版计入展示总数。
