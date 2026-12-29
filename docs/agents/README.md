# Qiting QA 与 Agent 文档
- [主流程单源](../AGENT-WORKFLOW.md)：实际监控行为以 owner 侧 `~/.hermes/issue-monitor/config.json` 为准。
- [WORKFLOW.md](WORKFLOW.md)：QA、分类与调度补充。
- [PROMPTS.md](PROMPTS.md)：各角色补充提示。
- [QUALITY_GATE.md](QUALITY_GATE.md)：测试证据与安全要求。
- [DEPLOYMENT.md](DEPLOYMENT.md)：接入与发布验证清单。

触发仅 `for:agent`；监控维护 `dispatched:codex`，`auto_merge: false` 默认只开 PR 等待人工合并。审查拒绝后原分支最多返工两轮，仍不过 → `for:owner`、`[Owner]` 标题前缀及原因评论。Codex QA/Reviewer 仅补充只读证据，不是额外触发或合并门。
仓库包含 CI、patrol、只读线上检测、Issue 去重、PR/Issue 模板和 Agent 规则。配置与实际运行须分别核实；不宣称自动发布、回滚、巡检或监控已验证。
