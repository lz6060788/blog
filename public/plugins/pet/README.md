# 小栖 · 黑白像素宠物

本项目专用的透明背景像素猫，使用内置 `image_gen` 生成。博客入口通过 CSS sprite atlas 播放；`pixel-cat.webp` 可单独预览。

## 动作与文件

- 主体：黑白像素猫，固定正面机位、尺度与脚底基线。
- 动作：轻微呼吸、尾巴回摆与眨眼。循环模式 `seamless`。
- 原始图 `pixel-cat-sheet.png`：4×4、16 个生成帧，1254×1254，RGBA 透明背景。
- 最终播放顺序：1 → 2 → 3 → 4 → 3 → 2 → 1 → 5 → 6 → 5 → 回到 1。6 个不同的生成帧组成 10 帧播放循环。
- 每帧 240ms，全循环 2.4 秒，无插帧。回摆复用原帧，没有重新绘制中间帧。
- 导出的 `pixel-cat.webp` 为 313×313、10 帧。分帧前仅排除源图最右、最下各 2px 空白边缘，使 4×4 网格整数对齐；原始图完整保留。
- 原生成序列在换行处出现轻微动作重置，最终采用连续前四帧的往返与第 5、6 帧的眨眼，避免使用不连续的后半序列。
- 系统开启减少动态效果时，入口静止在第一帧。
- `animation.json` 记录帧序、时长和文件 SHA-256。

## 内置生成工具的原始提示词

```text
Use case: stylized-concept / sequence-sheet animation. Asset: production pixel-art pet sprite sheet for a strict monochrome minimalist blog chat launcher. Generate exactly 16 chronological animation frames in one perfectly even 4 columns x 4 rows square grid, 1024x1024 canvas, each cell 256x256. Entire background must be true transparent alpha, no checkerboard drawn. A single original charming squat black-and-white pixel cat: large square head, two pointed ears, bright white pixel eyes with tiny black pupils, small white muzzle, black body with white bib and two white front paws, chunky upright curved tail on its right side. Front facing with slight three-quarter hint, seated. Restrained 1-bit retro handheld-game pixel art; crisp square pixel clusters, NO smooth vector outlines, NO antialiasing, NO colors, NO gradients, NO text. Use identical fixed pixel grid, character identity, proportions, scale and baseline in every cell. Each sprite fits within a centered 160x176 pixel bounding box per cell with at least 40px empty alpha margin; paws fixed at y=210 in every cell. All cells aligned to same anchor, no gutters, no borders, no labels or frame numbers. Animate a quiet seamless idle cycle: frames 1-4 slowly breathe upward by only one pixel-art unit, frames 5-6 blink eyelids gradually half shut then closed, frame7 half open frame8 open, frames9-12 slowly breathe down, frames13-16 return to identical initial breathing phase. Tail tip sways subtly through adjacent poses over the full cycle. Only tiny body compression, eyelid shape and tail tip change. Head must never translate sideways, paws never move, no rotation, no pose switch. Last-to-first transition must be seamless. This is a clean game-ready sprite atlas, not a poster or concept sheet; consistent chronology left-to-right then top-to-bottom.
```

生成器实际输出尺寸与提示词不同，以 `animation.json` 的实测尺寸为准。帧拆分与动画导出使用 `animate-static-sequence/scripts/assemble_sequence.py`，未进行内容插值。
