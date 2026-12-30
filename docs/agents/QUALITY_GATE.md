# Quality gate
本页列出 QA 证据与安全要求；Agent 派工、reviewer 返工和合并以 [AGENT-WORKFLOW.md](../AGENT-WORKFLOW.md) 及 owner 实际配置为准。
1. 可复现且根因明确的问题记录最小复现；环境故障不算产品 Bug。Codex QA 可提供只读证据，授权维护者决定 `for:agent`。
2. 修复在隔离分支。监控开普通任务 PR 时使用 `Closes #<issue>`；Bootstrap PR #2 仅引用初始化 #1，不自动关闭。附改动范围与证据。
3. npm ci; npm run build; npm run check; npm test; npm run smoke; node migration-test.cjs 全部成功；适用新增回归测试。
4. 视觉与交互：固定时间/季节/镜头、手机与桌面截图；确认真实可见的状态、无穿模、两人活动和存档；图像相似度需建立基线，不能把截图当作视觉验收通过。
5. 监控送独立只读 reviewer 审查 PR head；仅 APPROVE + BLOCKING: none 才考虑合并，实质 diff 变化重新审查。Codex QA/Reviewer 可以提供补充证据，不是额外派工或合并门。
6. 遵守 GitHub main 分支保护、required quality、独立授权审批及 stale review dismissal 等实际设定；禁止直接推送和强推，不绕过保护。验证失败 PR 无法合并。默认 `auto_merge: false`（只开 PR，owner/人工合并）；即使通过 CI 和审查也不自动启用合并。
7. REQUEST_CHANGES 在原分支/原 PR 返工最多两轮；仍不过改 `for:owner`、标题加 `[Owner]`、评论原因。不得新开返工 PR 或自动交 Codex 实施。
8. 发布候选使用固定 commit 构建产物、记录上一稳定 SHA；线上 smoke、版本一致及功能证据独立验证，发布未获真实授权/能力即 blocked。普通任务 Issue 关闭规则依主流程，勿把合并等同发布成功。
