# Qiting 自主 Bug 修复（批准决策 v1）
仓库：panyeung/Qiting（Public，待创建）。源码基线：v3.3，TypeScript / Three.js / Rapier / Playwright Core，沿用已有脚本。
## 调度
提交 main / PR -> CI；每 6 小时 UTC :23 -> patrol；Codex 深度 QA 动态 6/12/24 小时（开发初期/稳定开发/稳定运行），高危优先，额度不足暂停 AI，CI 继续。实际调度需在可用的 Codex automation 中配置；不调用独立付费 API 作为默认方式。
现有 Hermes 监控配置不重复搭建，仅加入本仓库。必须确认其过滤标签及维护者授权、锁机制、失败计数、重启恢复。无任务轮询不调用模型。OpenCode Go 采用已配置的低成本模型，不更改全局模型配置。
## Issue 状态
qa:triage -> for:hermes + confirmed -> in-progress -> review -> approved -> deployed -> verified -> close。失败 -> retry -> blocked/escalate:codex。标签应由授权角色设置；外部用户创建的 Issue 不能直接启动代理。
一级类型: bug / visual-bug / performance / security（证实后自动修复）；enhancement / feature / design（等待 Pan 批准）。风险、严重度、复现环境、commit、预期与实际、回归标准、脱敏证据必填。重复同一根因更新原 Issue，不重复创建。巡检阶段故障不是已确认产品 bug，故只创建 qa:triage 事件。
## 费用
CI 不消耗 AI token，但可能使用 Actions 资源。Codex 优先普通深度 QA，复杂视觉、架构和三次失败升级使用可用的高推理模型。不承诺具体模型名称、额度或 24/7 容量。每轮先查已有 issue/PR/run，避免重复调用。
## 角色
Codex QA 不改代码；Hermes 调度；OpenCode 修复；Codex Reviewer 独立验收；通过强制门禁后合并并发布；线上失败先停止发布、验证回滚，再通知 Pan。若权限/能力不足，保持 blocked，不虚构成功。
