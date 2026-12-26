# 星海巡礼场景

展厅由日夜两张环境图、可交互卡片、湖面倒影和独立的界面控件组成。卡片来自现有卡库。环境图不含卡牌或文字，换套组、调整窗口比例或隐藏界面都可以沿用。

两张背景均使用内置 ImageGen。先生成日景，再把日景作为夜景的编辑参考。替换素材时请保持两张图的地平线和云层轮廓一致。场景配色与遮罩在 [sky.css](../src/styles/sky.css)，卡片倒影和舞台尺寸在 [exhibition.css](../src/styles/exhibition.css)。

[分享预览图](../public/social-card.jpg)是展厅的 1200 × 630 页面截图，去掉了导航和操作按钮。修改首页主卡后，请同步更新分享预览图和 [index.html](../index.html) 中的首图预加载路径。导航测试会检查首图路径是否与默认卡组一致。

## [日景](../src/assets/daybreak.webp)

原始生成提示词

```text
Use case: stylized-concept. Asset type: full-bleed high-key environment painting behind a collectible card gallery in a premium fantasy game. Create an ORIGINAL breathtaking wide 16:9 anime landscape background plate, empty and serene. From a vantage point above the clouds, a boundless clear pale periwinkle blue sky reflected in an infinite tranquil shallow mirror-like lake, the soft horizon at 68 percent down. Frame the far left and right outer edges with billowing sunlit white cumulus clouds scudding in from off-frame, their exquisitely painted shadow planes tinged lilac, luminous cornflower blue and hints of peach. The clouds and sky are gently reflected in the glassy water in the bottom 30 percent, a few delicate horizontal ripple highlights. Subtle rainbows of tiny prismatic lens flares. Very fine thin bright white falling-star streaks crossing the upper sky diagonally, one more pronounced, a handful of four-point sparkles like faraway stars in daylight. Evocative, elegant, subtle, ethereal, cinematic depth, clean masterful hand-painted Japanese animation background art, confident painterly edges and airy light, beautifully detailed but with lots of peaceful light negative space. Bright luminous icy blue and white dominate; palest soft lavender, opal, blush pink highlights. Keep the middle 60 percent of the frame as open pastel sky fading to glowing near-white mist. Keep the top edge clear soft light blue. Keep the bottom center watery and very light. No distracting hero or focal point, no person, no cards, no text, no interface, no foreground objects, no borders, no landscape structures, no mountains, no trees or flowers, no planets, no sun disk, no dark tones, no watermark.
```

## [夜景](../src/assets/midnight.webp)

原始编辑提示词

```text
Use case: lighting-weather. Render a night-time counterpart of the attached original background painting, maintaining its precise panoramic 16:9 composition and empty central sky, the same cloud outlines framing far left and right, the same flat rippling water and horizon line. A very deep midnight-blue and twilight indigo summer night, no moon. Scatter fine glittering star dust and a few prominent four-point stars throughout sky, a few delicate shooting star trails. A restrained, faint gauzy ribbon of Milky Way at upper right. Delicately rim-light clouds in cool lilac and blue, the horizon is a soft line of faraway lavender light, bottom center water is dark blue with a few pale reflections. Luminous, immersive and elegant Japanese animation background painting, velvety rich blue shadows. Keep the sky behind white text dark, and leave negative space. No persons, no foreground objects, no cards, no UI, no lettering nor watermark.
```
