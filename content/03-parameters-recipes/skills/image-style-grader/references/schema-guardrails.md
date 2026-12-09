# Schema Guardrails & Memory-Color Redlines

本文件定义 `preset.schema.json` 标准调色配方的硬性数值边界与记忆色校验红线。Agent 输出任何参数配方前必须逐项核对，严禁越界。

## 1. `preset.schema.json` 数值边界

| 模块 | 参数键 | 合法范围 | 常规安全区 | 说明 |
| :-- | :--- | :-: | :-: | :-- |
| `light`  | `exposure`  |  `-5.0` ~ `+5.0`  | `-1.5` ~ `+1.5` | 单位 EV；超出 ±2.0 通常意味着前期曝光事故  |
| `light`  | `contrast` / `highlights` / `shadows` / `whites` / `blacks` |  `-100` ~ `+100`  |  `-60` ~ `+60`  | 优先通过 `highlights`/`shadows` 控反差，避免同时拉满 `contrast` 与 `blacks`  |
| `light.tone_curve`  | `point_rgb`  |  `[0..255, 0..255]`  |  X 严格递增  | 至少 2 个控制点；禁止出现倒置曲线导致色调翻转  |
| `color.white_balance` | `temperature` / `tint`  | `-100` ~ `+100`（相对） |  `-35` ~ `+35`  | `mode` 仅限 `as_shot` / `custom` / `auto`  |
| `color`  | `vibrance` / `saturation`  |  `-100` ~ `+100`  |  `-30` ~ `+25`  | 优先使用 `vibrance` 保护低饱和肤色，避免高 `saturation` 溢出  |
| `color.hsl.*`  | `hue` / `saturation` / `luminance`  |  `-100` ~ `+100`  |  `-40` ~ `+40`  | 覆盖 `red` / `orange` / `yellow` / `green` / `aqua` / `blue` / `purple` / `magenta` |
| `color.color_grading` | `hue`  |  `0` ~ `360`  |  —  | 角度制色相                  |
| `color.color_grading` | `saturation`  |  `0` ~ `100`  |  `0` ~ `25`  | 暗部/高光分离色调超过 30 易显脏或失真  |
| `color.color_grading` | `luminance` / `balance`  |  `-100` ~ `+100`  |  `-30` ~ `+30`  | `blending` 范围为 `0` ~ `100`  |
| `detail`  | `sharpening.amount`  |  `0` ~ `150`  |  `20` ~ `65`  | `radius` `0.5` ~ `3.0`；`masking` `0` ~ `100`  |
| `effects.grain`  | `amount` / `size` / `roughness`  |  `0` ~ `100`  | `amount <= 35`  | 胶片颗粒优先克制，避免覆盖面部微纹理  |

## 2. 记忆色与肤色红线（Memory-Color Redlines）

当 `skin_protection` 设为「严格锁定记忆色红线」时，必须遵守以下硬约束：

1. **肤色色相锁定（橙/红通道）**：
   - `color.hsl.orange.hue` 限制在 `-8` ~ `+8`（偏负易发红紫、偏正易发蜡黄发绿）；
   - `color.hsl.red.hue` 限制在 `-10` ~ `+10`；
   - `color.hsl.orange.saturation` 限制在 `-15` ~ `+12`，严禁通过拉高全局 `saturation` 提亮肤色。
2. **中灰与阴影分离色偏克制**：
   - 若暗部注入冷青/蓝绿色偏（`hue` 180°–230°），`color_grading.shadows.saturation` 建议 ≤ `12`，且 `color_grading.midtones.saturation` 应 ≤ `5`，防止肤色暗部发青发灰。
3. **环境记忆色基准**：
   - **天空蓝**：`blue.hue` 不宜大幅向青绿（< `-25`）或紫红（> `+20`）偏移，避免廉价滤镜感；
   - **植被绿**：允许适度向暖黄/低饱和电影绿收敛，但 `green.saturation` 低于 `-65` 易呈现枯萎病态；
   - **中性白/灰**：高光高反差区域（如白衬衫、建筑墙面）不可出现明显洋红或绿偏（`tint` 偏移需配合直方图复核）。
