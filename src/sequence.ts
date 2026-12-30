export const seasons = ["春 · 樱吹雪", "夏 · 流萤", "秋 · 夕枫", "冬 · 初雪"];
export const scenes = [
  "对望",
  "挥手",
  "品茶",
  "击掌",
  "起舞",
  "小憩",
  "掌心流萤",
  "默契鞠躬",
];
export const shots = [
  "缓推双人",
  "环绕双人",
  "Mochi 特写",
  "Pochi 特写",
  "后拉全景",
  "接力跟焦",
];
export const times = [4, 5, 6];
export type Take = {
  season: number;
  act: number;
  camera: number;
  seconds: number;
};
export const maxShots = 5;
export const fps = 24;
export function original(): Take[] {
  return [
    { season: 0, act: 1, camera: 0, seconds: 4 },
    { season: 1, act: 3, camera: 1, seconds: 4 },
    { season: 2, act: 2, camera: 2, seconds: 4 },
    { season: 3, act: 0, camera: 4, seconds: 5 },
  ];
}
export function normalize(raw: unknown): Take[] | null {
  if (!Array.isArray(raw) || !raw.length || raw.length > maxShots) return null;
  const list: Take[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") return null;
    const { season, act, camera, seconds } = item;
    if (
      ![season, act, camera, seconds].every(Number.isInteger) ||
      !seasons[season] ||
      !scenes[act] ||
      !shots[camera] ||
      !times.includes(seconds)
    )
      return null;
    list.push({ season, act, camera, seconds });
  }
  return list;
}
export function duration(list: Take[]) {
  return list.reduce((n, x) => n + x.seconds, 0);
}
export function start(list: Take[], i: number) {
  return duration(list.slice(0, i));
}
export function at(list: Take[], time: number) {
  let t = Number.isFinite(time)
      ? Math.max(0, Math.min(duration(list) - 1 / fps, time))
      : 0,
    i = 0;
  while (i < list.length - 1 && t >= list[i].seconds) {
    t -= list[i].seconds;
    i++;
  }
  return { i, t, shot: list[i], progress: t / list[i].seconds };
}
export const key = "qiting.storyboard.v1";
export function parseBoard(data: string): Take[] | null {
  try {
    if (data.length > 8192) return null;
    const parsed = JSON.parse(data);
    return parsed?.format === key ? normalize(parsed.shots) : null;
  } catch {
    return null;
  }
}
export function encodeBoard(list: Take[]) {
  return JSON.stringify({ format: key, shots: list }, null, 2);
}
