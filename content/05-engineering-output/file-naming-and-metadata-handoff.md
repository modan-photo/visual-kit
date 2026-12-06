---
id: "ENG-OUT-002"
title: "文件命名、元数据与可靠交付规范"
summary: "建立应对多机身、多存储卡的防冲突文件命名体系，按角色隔离原片、编辑指令与交付成品，确保每一张输出均可精确溯源。"
module: "05-engineering-output"
status: draft
tags: ["engineering-output", "file-naming", "metadata", "asset-management", "handoff"]
feature_potential: ui-helper
target_feature: "多机位防冲突文件命名模板生成器"
linked_recipes: []
---

# 文件命名、元数据与可靠交付规范

## 症状识别（When）

- 多台相机或多张存储卡合并导片时出现 `DSC0001.ARW` 重名覆盖，或导出成品 `final_v2_new.jpg` 彻底丢失与原始 RAW 的对应关系。
- 在操作系统资源管理器中直接重命名或移动原片，导致 Lightroom / Capture One 目录（Catalog）全线断链找不到源文件。
- 仅在相机或电脑快速浏览完缩略图，尚未核对文件数量与独立副本便匆忙格式化存储卡。

## 根因分析（Why）

- **目录与原片分离**：编目软件的目录文件（Catalog）仅保存组织结构、评级与非破坏性编辑参数，**并不会自动把原始照片文件打包嵌入其中**。
- **命名碰撞风险**：相机默认的四位流水号在跨机位、跨日期或突破 9999 张后必然发生冲突。
- **角色混放**：将原始采集文件、附属编辑文件（Sidecar `.xmp`）与不同规格的导出成品混在同一文件夹，极大增加误删与交付混乱概率。

## 决策路径（If-Then）

- **If** 拍摄结束导入存储卡文件 → **Then** 导入至独立的会话/项目目录，**立即核对导入文件总数与存储卡文件总数一致**，并按角色拆分三类边界：`原片（Originals）`、`编辑指令/目录（Edits & Sidecars）` 与 `交付成品（Deliveries）`。
- **If** 为多机身/多卡素材批量重命名 → **Then** 仅在编目软件内部或规范导入阶段执行，采用防冲突模式（如 `YYYYMMDD-project-camera-sequence`），并在元数据或映射清单中**保留相机原始文件名**，同时完整保留拍摄元数据与勘误记录。
- **If** 进行选片评级与项目交接 → **Then** 使用精简统一的评级/色标词汇表，显式保存编辑指令，验证至少一份独立物理副本无误后，随机抽取一张最终导出成品反向验证能否准确追溯到其源 RAW 文件。

## 校验红线

- **绝不在编目软件外随意重命名/移动已纳管原片而不重新链接**。
- **绝不把同一块硬盘上的第二个文件夹当成独立备份**，也绝不仅查缩略图即清卡。
- 合格的项目交接包（Handoff）必须同时包含：**可识别原片 + 可重现编辑指令 + 约定规格的交付成品**。

## 工具/产品转化构想

可转化为「多机位防冲突文件命名模板生成器」（`ui-helper`）：根据日期、项目代号、机身编号与序列位数生成跨平台安全的 `kebab-case` 命名规则及导出溯源校验表。已同步登记至 [FEATURE-BACKLOG.md](../../FEATURE-BACKLOG.md)。

## 参考资料

- [Back up Lightroom Classic catalogs / 备份 Lightroom Classic 目录](https://helpx.adobe.com/lightroom-classic/desktop/manage-catalogs-and-files/back-catalog.html) — Adobe
