import type { State } from "./life";
import { hasPrivateDates, withoutPrivateDates } from "./chronicle";

// Checkpoints and main saves use the same opt-in rule for a local file.
// Copies sent to a remote endpoint never include private calendar entries.
export function exportGarden(v: State, include = (question: string) => window.confirm(question)) {
  const redact = hasPrivateDates(v) &&
    !include("在本次 JSON 备份中包含生日和自定义纪念日吗？选「取消」仍将导出庭院，但不包含私人日期。");
  return JSON.stringify(redact ? withoutPrivateDates(v) : v);
}
