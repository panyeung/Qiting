# Quality gate
1. Codex QA 可复现且根因明确，问题归类并记录最小复现；环境故障不算产品 bug。
2. 修复在独立分支；PR 引用 issue（不要用 fixes/closes 关键词），附改动范围与证据。
3. npm ci; npm run build; npm run check; npm test; npm run smoke; node migration-test.cjs 全部成功；适用新增回归测试。
4. 视觉与交互：固定时间/季节/镜头、手机与桌面截图；确认真实可见的状态、无穿模、两人活动和存档；图像相似度需建立基线后启用，不能把截图当作已通过视觉判断。
5. 独立 Codex reviewer 针对准确 head SHA 审查；任何后续提交作废旧验收。
6. GitHub Settings Ruleset/branch protection: main 禁止直接推送和强推；要求 PR、quality 状态、至少一个独立授权审批及 stale review dismissal；保持管理员同样受控。若 GitHub 套餐/账户身份限制导致无法实施，不启用自动合并。验证一个故意失败 PR 不能合并。
7. 部署候选使用固定 commit 的构建产物，记录上一稳定 SHA。只有通过真实线上 smoke、版本一致与功能证据才能关闭 Issue。无自动部署或回滚 API 时将发布门禁标为 blocked。
8. 连续三次 Hermes 修复失败移交 Codex；Codex 实施后必须另一个独立 reviewer 验收；仍失败通知 Pan，不循环。
