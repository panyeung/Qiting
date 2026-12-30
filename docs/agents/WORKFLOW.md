# Qiting QA 与 Agent 工作流
**流程单源：[AGENT-WORKFLOW.md](../AGENT-WORKFLOW.md)。** 实际监控行为以 owner 侧 `~/.hermes/issue-monitor/config.json` 为准；本页仅补充 QA 及安全要求，不另定义派工或合并机制。

## 调度
提交 main / PR → CI；每 6 小时 UTC :23 → patrol（配置存在不等于已执行）。Codex 深度 QA 可按需设为 6/12/24 小时（开发初期/稳定开发/稳定运行），高危优先，额度不足暂停 AI，CI 继续。实际调度及执行能力需验证，不调用独立付费 API 作为默认方式。
复用现有 Hermes/Manager issue-monitor：`for:agent`、`dispatched:codex`（监控自动管理）、`issue-text` worker、看板 `qiting`；核对维护者授权、锁与重启恢复。不得修改其他仓库或全局模型配置。

## Issue 状态
巡检事件先标记 `qa:triage`；Codex QA 只读复现、分类、去重，确认问题后由授权维护者决定是否添加 `for:agent`。需 owner 决定的事项使用 `for:owner`，不添加自动触发标签。其他分类/状态标签可用于记录，不触发派工。
类型：bug / visual-bug / performance / security；enhancement / feature / design 须经 Pan 批准。记录风险、严重度、复现环境、commit、预期与实际、验收条件与脱敏证据。重复根因更新原 Issue；环境故障不是已确认产品 Bug。

## 实现与审查
监控派发隔离 worktree 中的 worker 实现、测试、commit，由监控 push、开 PR（普通任务使用 `Closes #<issue>`）并送只读 reviewer。审查输出按主流程文档；REQUEST_CHANGES 派回原分支、更新原 PR，最多两轮仍不过则改为 `for:owner`，标题前缀 `[Owner]`，评论原因。不得另开返工 PR 或自动转 Codex implementer。
`auto_merge: false`，默认只开 PR、等待 owner/人工合并，即使 reviewer 通过且 CI 全绿也不自动合并。只有 owner 显式修改该仓配置才可能启用自动合并，并遵守主流程及 GitHub 分支保护。落后 main 时先将 main 并入 PR 分支，实质变化重新审查。Bootstrap #2 仅引用 #1，不自动关闭初始化跟踪 Issue。

## QA 与费用
Codex QA/Reviewer 可提供只读审查或证据，不是额外触发或独立合并门。CI 不消耗 AI token，但可能使用 Actions 资源；先查已有 Issue/PR/run，避免重复调用。发布与回滚独立于合并，需真实授权、版本与线上验证；不足则记录 blocked。
