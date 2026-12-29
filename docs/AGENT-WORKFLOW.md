# Qiting Agent Issue 流程

本仓库由 Hermes/Manager 的 issue-monitor 跟踪；本文件是仓库内的流程单源。

## 接入配置（当前）

- 触发标签：`for:agent`（issue 必须带此标签才自动处理）
- 自动派发标签：`dispatched:codex`（监控添加，不手填；关闭后清理）
- worker：`issue-text`（隔离 worktree 实现；不直接 push/merge）
- 看板：Hermes kanban board `qiting`
- `auto_merge: false`（默认只开 PR，不自动合并；要自动合并需 owner 在 `~/.hermes/issue-monitor/config.json` 显式把该仓 `auto_merge` 设为 `true`）
- `images: false`（默认不接图像生成；需要时 owner 显式开启）

## Issue 怎么写

- 带 `for:agent` 标签；写清目标、要读的文件、验收命令与条件、前置依赖；不要用 PR 当需求入口。
- 需要 owner 决定/批准的事项用 `for:owner`（此仓库目前可另行创建该标签）；不要写 `for:agent`。
- 分批任务：每批一个子 Issue（正文写 `Part of #<总任务>`）；总任务不自动派发；批次 PR 只关子 Issue；全部子任务关闭后自动关闭总任务。

## 自动处理流程

1. issue-monitor 每 5 分钟扫描本仓库带 `for:agent` 的 open issue。
2. 先加 `dispatched:codex`，再在独立 worktree/branch 启动 `issue-text` 实现；worker 负责实现、测试、commit（不 push/merge）。
3. 完成后监控自动 push 分支、开 PR（`Closes #<issue>`）、送 `reviewer` 只读审查。
4. 审查最后两行必须是 `VERDICT: APPROVE|REQUEST_CHANGES` 和 `BLOCKING: none|<列表>`。
5. 仅 `APPROVE + BLOCKING: none` 才考虑合并；若分支落后 `main` 先自动并入 `main`，检查全绿、无冲突、diff 无实质变化（否则重新审查）才合并；本仓库默认 `auto_merge:false`，因此只开 PR 等 owner/人工合并。
6. 审查 `REQUEST_CHANGES`：自动把审查意见派回**原分支**返工并更新原 PR（不开新 PR/新分支）；最多两轮；两轮后仍不过，issue 改为 `for:owner`、标题前缀改 `[Owner]` 并评论原因。
7. 落后 `main` 的 PR（含未来开启的图像 PR）自动并入 `main`，必需检查全绿才合并，diff 有实质变化重新审查。
8. 陈旧 `dispatched:codex`：无存活 worker、无 open PR 引用且超过 2 小时会被清掉并重排。

## 本地/命令（owner 侧）

- 仓库：`~/Projects/Qiting`
- 配置：`~/.hermes/issue-monitor/config.json`（repos 项含 repo/path/board/base_branch/trigger_labels/worker_profile/auto_merge/images）
- 日志：`~/.hermes/issue-monitor/logs/monitor.log`
- 接入脚本：`python3 ~/.hermes/profiles/assistant/scripts/track_repo.py owner/repo`

## 边界

- worker 不 push/merge main；不创建新 PR 做返工；只在原分支更新。
- `dispatched:codex` 只由监控维护，不手填。
- 不在本仓库使用其它仓库的 `for:codex`/`for:hermes`/`文本`/`图像` 规则；本仓库触发规则是 `for:agent`。
