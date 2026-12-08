# Feature Backlog

用于登记和追踪从 `content/` 知识点转化为 `src/tools/` 工具/功能的开发需求清单。

| 优先级 | 来源模块 | 知识点 | 目标工具/功能 | 类型 | 状态 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| P1 | `01-theory-foundation/light-and-tonality` | 曝光互易律与测光影调定位（`TH-TON-001` / `TH-TON-002`） | 曝光参数等效换算与 EV 模拟器 | `ui-helper` | 待开发 |
| P1 | `01-theory-foundation/optics-and-texture` | 景深与等效视角（`TH-OPT-001` / `TH-OPT-002`） | 景深、超焦距与等效视角交互计算器 | `ui-helper` | 待开发 |
| P1 | `01-theory-foundation/color-science` | 色温与绿—洋红偏色（`TH-COL-001`） | 白平衡与混合光源偏色模拟控件 | `ui-helper` | 待开发 |
| P1 | `02-aesthetics-style-dna/color-palettes` | 黑白通道映射美学（`DNA-CLR-001`） | RGB 通道混合器实时黑白预览 | `shader-algo` | 待开发 |
| P1 | `05-engineering-output` | 静态内容索引与引用校验（提炼自 `photo-base`） | 静态内容索引构建与 Frontmatter 校验器 | `ui-helper` | 待开发 |
| P1 | `05-engineering-output` | 前后效果对比交互设计（提炼自 `photo-base/docs/image-prompts.md`） | Before/After 叠层滑块对比组件（含宽高比校验、键盘/触控与并排回退） | `ui-helper` | 待开发 |
| P2 | `02-aesthetics-style-dna/lighting-physics` | 光向与光源表观尺寸（`DNA-LGT-001`） | 光向与光源表观尺寸软硬光交互模拟器 | `ui-helper` | 待开发 |
| P2 | `04-troubleshooting-sop/genre-sops` | 无跟踪星野曝光边界（`SOP-GNR-010`） | 星空无跟踪安全快门（NPF/500 法则）计算器 | `ui-helper` | 待开发 |
| P2 | `04-troubleshooting-sop/pre-to-post` | 可重复 RAW 显影起手基线（`SOP-P2P-001`） | RAW 中性基底初始化预设与检查清单 | `preset-data` | 待开发 |
| P2 | `05-engineering-output` | 交付规格约定（`ENG-OUT-001`） | 导出交付规格校验与配置生成器 | `preset-data` | 待开发 |
| P2 | `05-engineering-output` | 多机位防冲突命名规范（`ENG-OUT-002`） | 多机位防冲突文件命名模板生成器 | `ui-helper` | 待开发 |
| P2 | `05-engineering-output` | 参数化模板变量引擎（提炼自 `photo-base/docs/image-prompts.md`） | 提示词与配方参数化变量渲染校验器（`{{var}}` 替换与非法值拦截） | `ui-helper` | 待开发 |
