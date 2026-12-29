# Deployment / Activation checklist
- [x] Pan 创建 public panyeung/Qiting，并授权 GitHub app 访问。
- [x] Pan 明确授权全部原始资产公开。审核来源及公开权限；CREDITS.md 声明 Poly Haven CC0、第三方库许可、原创音频及用户形象派生角色；确认角色、Blender/GLB、音频和存档可公开、且没有私有信息。不要自动给整个项目添加开源许可证；package.json 的 ISC 字段不是完整的授权证明。先确定用户希望采用的许可证。
- [ ] 上传已审核源码、完整许可文件及自动化配置。不要提交 node_modules、凭据、私有存档、私人日志。扫描并人工复核所有文本、二进制元数据和 Git 历史。正式初始基线应与已审核内容一致。
- [ ] 在 GitHub 创建标签 qa:triage, confirmed, for:hermes, for:codex, in-progress, review, approved, deployed, verified, blocked, escalate:codex, bug, visual-bug, performance, security, enhancement, feature, design。
- [ ] 保护 main（见 QUALITY_GATE）。将 GitHub Actions 的写权限限制到 trusted main 巡检 triage job；公共 PR 只读无 secrets。部署凭据只授予专用可信发布执行器。
- [ ] 设置仓库变量 QITING_LIVE_URL 为用户给定 Muse 线上入口；如链接含访问密钥，改用保密环境配置并禁止输出。在线测试用独立浏览器上下文，不修改真实用户存档。
- [ ] 手动运行一次 CI 与 patrol；确认 artifact、重复巡检去重、故障不直接派工；确认分支保护能阻止未验收 PR。
- [ ] 添加仓库至现有 Hermes 监控清单，核对标签与锁机制；使用模拟 Issue 演练 3 次失败升级。
- [ ] Codex Project 安排 6/12/24 小时深度 QA 与 PR 审查；允许独立身份/检查；验证可自动触发。若仅有聊天 automation，不能当成 CI 执行环境的保证。
- [ ] Muse 官方能力未确认：索取支持的发布/替换及回滚接口和权限；禁止猜测 API 或不安全地自动化账号。建立独立 staging、固定版本包、回滚演练后才能启用自动发布。线上版本读取若为 blocked 必须人工排障，不算成功。
- [ ] 状态页面和每日报告：以 Actions run、Issue/PR 状态生成，静态健康页面只显示公开脱敏信息，报警通知先确定实际投递渠道。现阶段 patrol run summary 为基础状态源，独立页面和提醒仍需接入。

- 资产分块还原：`python3 ops/materialize-assets.py`，保留 `assets/chunks/` 和清单，禁止把还原产生的两个大文件重复提交。
