# Deployment / Activation checklist
派工与合并的单源为 [AGENT-WORKFLOW.md](../AGENT-WORKFLOW.md)，实际监控以 owner 的 `~/.hermes/issue-monitor/config.json` 为准。
- [x] Pan 创建 public panyeung/Qiting，并授权 GitHub app 访问。
- [x] Pan 明确授权全部原始资产公开。审核来源及公开权限；CREDITS.md 声明 Poly Haven CC0、第三方库许可、原创音频及用户形象派生角色；确认角色、Blender/GLB、音频和存档可公开、且没有私有信息。不要自动给整个项目添加开源许可证；package.json 的 ISC 字段不是完整的授权证明。先确定用户希望采用的许可证。
- [ ] 审核源码、完整许可文件及自动化配置。不要提交 node_modules、凭据、私有存档、私人日志。扫描并人工复核所有文本、二进制元数据和 Git 历史。
- [ ] 核对 GitHub 标签：`for:agent` 为唯一触发标签，`dispatched:codex` 由监控维护，`for:owner` 为 owner 决策/返工升级（缺失时由 owner 补建）。qa:triage、confirmed、in-progress、review、approved、deployed、verified、blocked、bug、visual-bug、performance、security、enhancement、feature、design 等仅作 QA 或状态分类；保留旧标签定义不表示启用旧派工机制。
- [ ] 核对 main 分支保护与 required quality CI、独立授权审批规则；公共 PR 只读无 secrets。Actions 写权限仅给 trusted main 巡检 triage job，部署凭据只授予可信发布执行器。验证失败 PR 无法合并。
- [ ] 核对既有 Hermes/Manager 配置：board `qiting`、worker `issue-text`、触发 `for:agent`、`auto_merge: false`、`images: false`；验证授权、锁与去重、重启恢复。模拟审查拒绝回原分支最多两轮，仍不过 → `for:owner` + `[Owner]` 标题前缀 + 原因评论；不新开返工 PR。
- [ ] 默认仅开 PR、等待 owner/人工合并。CI、reviewer 通过不自动启用合并；只有 owner 显式修改配置才可考虑自动 merge。
- [ ] 手动验证 CI 与 patrol 的实际运行，确认 artifact、重复事件去重和故障不直接派工。Codex 深度 QA / 可选只读 PR 证据审查、状态页与每日简报、异常通知需验证实际调度和投递；不得当作 CI 或新增合并门禁。
- [ ] 设置仓库变量 QITING_LIVE_URL 为用户给定 Muse 线上入口；如链接含访问密钥，改用保密环境配置并禁止输出。在线测试使用隔离浏览器上下文，不修改真实用户存档。
- [ ] Muse 官方发布/替换及回滚能力与权限待验证，禁止猜测 API 或不安全账号自动化。先建立 staging、固定版本包、回滚演练及线上 smoke；未验证则 blocked，不发布。发布不因合并而自动启用。

资产分块还原：`python3 ops/materialize-assets.py`，保留 `assets/chunks/` 和清单，禁止把还原产生的两个大文件重复提交。
