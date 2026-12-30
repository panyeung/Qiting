export const languages = ["zh","en","ja"] as const;
export type Language = typeof languages[number];

export function local(lang: Language) {
  return (zh: string, en: string, ja: string) => lang === "en" ? en : lang === "ja" ? ja : zh;
}
