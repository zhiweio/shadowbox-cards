# 人物闪卡印刷分层与续作

在仓库根目录运行 [分层脚本](../scripts/process_shadowbox_v3.py)。全量发布流程见 [人物卡 SOP](CARD_PRODUCTION_SOP.md)。

## 环境和输入

本机已通过 Python 3.11、Swift 6.2、macOS 15、Apple Silicon 实测。需要系统字体宋体、Avenir Next、Bodoni 72 Smallcaps 和带 Vision 的 Swift 工具链。Python 依赖包括 NumPy、OpenCV、Pillow、PyTorch、Transformers、Hugging Face Hub、ONNX Runtime 和 rembg。首次加载需要本地模型缓存或联网下载。模型分别为 `depth-anything/Depth-Anything-V2-Small-hf`、`isnet-anime` 和 `Carve/LaMa-ONNX` 的 `lama_fp32.onnx`。

按工单 `cards[].slot` 读取 `<raw-root>/<packId>/V3-<slot>.png`，保留两位卡号。基础卡位为 01–12，泳装为 13，约尔加绘为 14–19。缺号见[退稿与停笔清单](../production/withheld.json)。分层脚本要求可读竖图，最小 840 × 1176。请按 SOP 使用高清原图。每批单独指定原画根目录，避免旧版同名图混入新批次。

## 批量命令

以下示例使用独立的本地批次目录，`r12b` 仅为示例。已发布文件启用长期缓存，替换旧图时务必分配新版本。

```bash
python3 -u scripts/process_shadowbox_v3.py \
  --spec assets-local/specs/nami.json assets-local/specs/gi-raiden-shogun.json \
  --raw-root assets-local/edition12-raw \
  --out-root assets-local/edition12 \
  --qa-root assets-local/edition12-qa \
  --fit-cache assets-local/edition12-preview \
  --version-tag r12b --cpu-threads 2 --available --resume
```

- 多个 spec 共用一次模型加载。用 `--only 04,12` 只处理指定卡位。脚本按完整 spec 中的次序编号，保留同包其余条目。
- 建议将同一批次的 spec 传给同一个进程，避免并行命令各自加载模型。默认每个推理引擎使用两个 CPU 线程，OpenCV 使用单线程。内存紧张时可指定 `--cpu-threads 1`。每张卡结束后回收暂存数据和 MPS 缓存，继续复用模型权重。线程设置不改变推理分辨率或 WebP 编码质量。
- `--available` 允许原画分批到达，日志显示缺失数量。任何已到达的损坏原画仍会报错。
- `--resume` 核验原图、spec、分层脚本、七个 WebP 文件和 QA 条带的摘要。仅复用完全匹配的卡位。更改同包根级字段会使该包所有卡位失效。未发布的构建可在原目录续作。
- 脚本逐卡保存 `pack_manifest.json` 与 `catalog_snippet.ts`，同一包使用文件锁避免并发覆盖。这两个文件可能只包含已完成的部分，不能据此判断整包完成。根目录的线上 `manifest.json` 在发布步骤单独合并。
- 在 QA 根目录中保留每张卡的 `qa_card_<slot>_<version>.jpg` 和同名 JSON 校验记录。请勿上传校验记录、缓存或原图。

## 先预检构图

已有本地模型后，可先运行 `python3 -B -u scripts/preview-frames.py nami gi-raiden-shogun`。只看个别位置时加 `--only 03,07`。预检按印刷尺寸输出全图、人物、铭文和取景信息，放在 `assets-local/edition12-preview/<id>/`。这一步适合筛选原图、手工描前景和修正取景，最终仍须逐卡完成七联复核。

预检和正式分层都支持复用尚未加手工修正的无损取景结果。正式运行加上 `--fit-cache assets-local/edition12-preview` 即可。原画、代码、分割选择、出血和裁切参数任一变化都会触发重新计算。缓存文件损坏也会重建。特写与手工轮廓在读取后单独应用。这些文件只放本地。

## 构图控制

以下字段可以放在 spec 根级或单张卡片里。单张设置优先。

| 字段 | 使用场景 |
| --- | --- |
| `"fit": "auto"` | 新批次推荐。先分割，再缩放原画，让检测到的主体尽量落在两条铭文分隔线之间。 |
| `"fit": "bleed", "artHeight": 0.85` | 指定原画在 840 × 1176 画幅中的高度比例，范围 0.5 至 1。0.85 表示把完整原画缩至约 1000 像素高，保留头饰和鞋尖。 |
| `"fit": "crop"` | 沿用旧版默认裁切。只在原图上下留白充足时使用。可通过 `topCropDivisor` 调整上下裁切分配。 |
| `"heroMask": "balanced"` | 默认以 Apple Vision 为主体边界，再以 isnet-anime 增补发丝和配饰。 |
| `"heroMask": "vision"`、`"anime"` 或 `"union"` | 其中一种分割错误时可单独选另一种，或取两者并集保住细长武器。并集容易误收背景栏杆和镜面倒影。 |
| `"heroBottom": 0.92` | 将主体轮廓在画面高度的 92% 处截断，避免把脚下倒影算作人物。先确认鞋尖完整。auto 和 bleed 基于原画，crop 基于裁切后的画幅。 |
| `"edgeSpread": {"left": 0.15, "right": 0.12}` | 原画边缘的围巾、木桌等横跨出血区时，可以选择允许向外延展的窄条，消除直切线。键为 left、right、top、bottom，值为原画对应宽或高的比例，范围 (0, 0.35]，仅用于 auto 或 bleed。中间像素保持原位。 |

自动与手动出血都会在主体外的背景区域缓慢延展边缘，再用 LaMa 补全余量。对碰到左右单边的裙摆或大型道具，原画会贴齐对应画边。出血无法还原原图已截断的手脚。

逐张对照原始 PNG 和 full 检查头饰、手、鞋、道具与画框关系。原画已经裁掉头发尖端或肢体时应重绘。边缘延展仅适合少量可变形背景，避开脸部、手脚和刚性结构。变更参数后依据最新的 full 重新量取该边外侧的轮廓。

人脸检测失败时先看 QA 和原图。如果取景偏移，可为单张卡指定 `"closeupCrop": {"cx": 0.55, "cy": 0.215, "span": 0.36}`。坐标以最终画幅左上角为原点，均为归一化值。显式中心同时决定脸部金线保护范围。

## 单卡修正主体与前景

先在 `full.webp` 上确认最终构图，再为单张卡标记多边形。每个区域由至少三个 `[x, y]` 点组成。左上角为 `[0, 0]`，右下角为 `[1, 1]`，用像素坐标除以 840 和 1176 即可。最后一点自动连回起点。区域可以分开或重叠，边界自动抗锯齿。调整过出血、裁切或原画后要重新检查坐标。

| 单卡字段 | 效果 |
| --- | --- |
| `heroExclude` | 从 L3 移除误收的背景、地面反光等。 |
| `heroInclude` | 在移除之后补回 L3 漏掉的辫梢、手指、细线和配饰。 |
| `foreContours` | 把指定区域加入 L4。自动避开人物和面部，若全部被遮挡会报错。 |
| `replaceFore` | 默认 `false`。设为 `true` 时只使用 `foreContours`，适用于自动分割为空或碎屑过多的画面。 |

例如画面底角两块三角棱镜可以按实际轮廓设置以下字段。

```json
{
  "replaceFore": true,
  "foreContours": [
    [[0, 0.932], [0.083, 0.879], [0.125, 0.956], [0.056, 0.97], [0, 0.966]],
    [[0.841, 0.962], [0.92, 0.874], [1, 0.944], [1, 0.956], [0.92, 0.971]]
  ]
}
```

修正发生在取景之后、背景补全之前。主体变化会同步进入轮廓金线，前景变化会同步进入远景和中景。沿用 `--resume` 重跑并复核七联图即可。没有标注的卡继续使用原有自动分割。

## 交付前

沿用相同路径与版本，把命令尾部的 `--available --resume` 替换为 `--verify`，去除 `--only`。它逐卡核验原画、七层、QA、清单和 TypeScript 片段，缺失或修改时以非零状态退出，期间不加载模型。若同包混用了不同版本，按版本分组并配合 `--only` 校验，确保覆盖全部卡位。

逐张检视七联图。重点查看发丝、手指、鞋跟、武器和裙摆是否缺失，背景是否留下残影，边缘有无色带，两行标题是否与人物重叠。深色画幅和透明披帛需同时核对原图及合成效果。仅在工单所列卡位全部通过视觉复核后合并到发布清单。不要按文件数量推断卡号。

无需启动模型即可运行本地回归测试。

```bash
python3 -B -m unittest discover -s tests -p 'test_shadowbox_layers.py' -v
```
