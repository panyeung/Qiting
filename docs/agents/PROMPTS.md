# Agent prompts
以下是 QA 与实现的补充提示。派工、审查返工与合并以 [AGENT-WORKFLOW.md](../AGENT-WORKFLOW.md) 和 owner 实际配置为准。

## Codex Project — Master / QA
只读 QA、证据核查、分类、去重。先列出现有 Issue、PR、CI；针对固定 commit 验证现有测试与必要复现、固定镜头/天气、两名居民、活动、路径、存档、手机、材质和音频。确认为产品 Bug 才记录根因、步骤、预期/实际、脱敏证据及验收标准；授权维护者决定是否添加 `for:agent`，不得擅自触发派工。运行环境、权限或发布能力缺失时报告 blocked。深度 QA 可按需调度，额度不足暂停 AI；不改产品源码，不作为合并额外门禁，也不接管失败返工实施。

## Hermes / Manager issue-monitor
复用已有监控，不修改其他仓库；扫描带 `for:agent` 的合规 open Issue，自动维护 `dispatched:codex`，看板 `qiting`，派发 `issue-text` worker。监控负责 push 分支、开 PR（普通任务使用 `Closes #<issue>`）、送只读 reviewer。审查拒绝后派回原分支并更新原 PR，最多两轮；仍不过则改 `for:owner`、标题加 `[Owner]`、评论原因。不另开 PR、不自动转 Codex implementer。默认 `auto_merge: false`，不自动 merge；owner 显式配置才允许考虑自动合并。新功能/设计需 Pan 批准。

## issue-text worker
在隔离 worktree/分支实现监控派发的单一 Issue；阅读项目规则、先复现，再最小修改、添加回归覆盖、测试并 commit。保留原布局、两位居民和存档兼容。不改权限或其他项目，不上传凭据，不自行 push/merge，不自我验收。回报 commit、测试 command/result、失败证据。

## Read-only reviewer
监控 reviewer 独立于实现者，对实际 PR head SHA、CI、根因和回归断言作证据验收；确认无危险 workflow 改动或无关变动。最后两行必须是 `VERDICT: APPROVE|REQUEST_CHANGES` 与 `BLOCKING: none|<列表>`（详见主流程）。Codex Reviewer 可额外只读提供意见，不作为独立派工/合并门。通过审查和 CI 不等于自动 merge；部署后仍需同版本线上验证，失败停发并按已演练路径回滚。
