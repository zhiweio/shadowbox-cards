# 星海巡礼场景

[展厅预览](../public/social-card.jpg)使用真实首页卡组。日景和夜景共用原画、星盘和云层。日景默认开启，用户选择会保存在本地，链接中的 `theme=gallery` 或 `theme=obsidian` 可以指定初始主题。

## 天空和水面

- [CelestialSky](../src/components/CelestialSky.tsx) 将云层、流星、夜间星座、湖面与星光分开绘制。天色和水色在 [tokens.css](../src/styles/tokens.css) 中统一定义。[scenery.css](../src/styles/scenery.css) 按比例调整地平线和左右云层的取景。阅读和操作较多的页面会降低背景对比度。
- [云层](../src/assets/cloud-bank.webp)是通过 ImageGen 生成的独立透明插画。原图为正方形，云体从左上往右下延伸，右上方留空。以白、冰蓝和淡暖黄分块绘制。左右两边共用同一张透明图。夜间通过背景混合改变受光效果。
- [展厅](../src/styles/exhibition.css) 将卡牌底部倒转，使用[波纹轮廓](../src/assets/ripples.svg)截取水面反光。纹理和倒影不接受点击。卡面保留原画，边框光泽由实色金线、切角、阴影和跟随倾斜的反光片组成。
- [星盘卡背](../src/assets/pack-seal.svg)由矢量路径构成。展厅、拆包和翻牌共用同一份图形。工艺坊的 [11 种镀膜](../src/lib/foils.ts)使用可平铺的实色图案，缩略图、卡面和兼容预览共享同一份纹样。

## 配色

| 用途 | 日景 | 夜景 |
| --- | --- | --- |
| 页面底色 | `#eaf5ff` | `#0c1e43` |
| 晴空 | `#d1e7ff` | `#112e62` |
| 主文字 | `#12294f` | `#f6fbff` |
| 主按钮与文字 | `#2462eb`、`#ffffff` | `#ffcf58`、`#132d5a` |
| 选中项 | `#154fc8` | `#85ceff` |
| 心愿 | `#bd1d43` | `#ff9ca7` |

卡牌印刷色固定为宝蓝、云白、暖金和珊瑚。修改 `--print-*` 时同步更新 [PRINT_INK](../src/lib/parallax-cards/tokens/motionTokens.ts) 和矢量素材。运行 `npm test` 检查日夜对比度、印刷色、安装素材和无渐变约束。

## 移动端

- 竖屏底栏有五个入口。长列表下滑时收成居中的当前页按钮，上滑或轻点展开。再次点击选中项回到顶部。使用键盘时保持展开。矮横屏将导航移至顶部。
- 由 `--safe-top/right/bottom/left` 保留系统边界。搜索弹窗根据可见视口和软键盘调整列表高度，手动选包时保留列表，点放大镜直接输入。设置与帮助内容单独滚动。
- 控件间距以 4px 为基本单位，常用圆角依次为 4、8、12、16、20、24px。卡册工具栏用 20px 外圆角、8px 内距和 12px 输入框圆角。卡片按实物比例缩放。
- 参考 [Kubai 移动页面](https://vibedesign.tips/023-mobile-web/)、[连续圆角](https://vibedesign.tips/004-continuous-corners/) 和[设计系统检查](https://x.com/Kubai087/status/2123266417671958600)。

## 换图与验收

首页主卡变更时，同步检查 [index.html](../index.html) 的首图预加载链接。更新[分享图](../public/social-card.jpg)时使用 1200 × 630 的展厅，保留品牌和标题，隐藏导航和操作按钮。[安装页](../public/manifest.webmanifest)使用[手机截图](../public/screen-mobile.jpg)和[桌面截图](../public/screen-desktop.jpg)，分别为 780 × 1688 与 1440 × 900。

生产构建要检查竖屏、横屏、安全区、弹出键盘、减少动态效果和禁用 WebGL 后的完整操作。重点检查翻面时卡名是否可读、最后一条搜索结果是否可点、卡册底部是否能滚动到最后一张。
