import type { State } from "./life";
import type { Household } from "./household";
import { local, type Language } from "./language";

// The wall print and the note use the same variant IDs as the ordinary
// displays. The small print on the fridge borrows the wall art geometry.
export const arrangements = {
  tea: { frame: 1, fridge: 1 },
  art: { frame: 2, fridge: 2 },
  film: { frame: 3, fridge: 3 },
  walk: { frame: 1, fridge: 2 },
} as const;
type Idea = keyof typeof arrangements;
const spots = ["frame", "fridge"] as const;

export type HomeProject = {
  idea: Idea;
  stage: 0 | 1 | 2;
  paused: boolean;
  // Before-images only. Do not copy pins, permissions, saved work or diary text.
  frame: number;
  fridge: number;
};

export function homeProjectIdea(v: State): Idea | undefined {
  if (v.household?.project) return v.household.project.idea;
  // A full, all-favorite archive may not contain the latest diary entry.
  for (const entries of [v.mind.diary, v.chronicle?.memories ?? []]) {
    for (const e of entries) {
      if (e.who === 4) return "walk";
      if (e.who !== 2) continue;
      if (e.activity === 7) return "tea";
      if (e.activity === 6) return "art";
      if (e.activity === 2) return "film";
    }
  }
}

export function projectSitesOpen(h?: Household) {
  return !!h && spots.every(k => h.decor[k].allowed && !h.decor[k].locked);
}

export function validHomeProject(h: Household) {
  const p = h.project, own = Object.prototype.hasOwnProperty;
  return !!p && typeof p === "object" && !Array.isArray(p) &&
    Object.keys(p).length === 5 &&
    ["idea", "stage", "paused", ...spots].every(k => own.call(p, k)) &&
    typeof p.idea === "string" && own.call(arrangements, p.idea) &&
    [0, 1, 2].includes(p.stage) && typeof p.paused === "boolean" &&
    !(p.stage === 2 && p.paused) && projectSitesOpen(h) &&
    spots.every((k, i) => Number.isInteger(p[k]) && p[k] >= 0 && p[k] <= 3 &&
      h.decor[k].item === (i < p.stage ? arrangements[p.idea][k] : p[k]));
}

export function requestHomeProject(v: State, idea: Idea) {
  const h = v.household;
  if (!idea || !projectSitesOpen(h) || h.project || homeProjectIdea(v) !== idea) return false;
  h.project = {
    idea, stage: 0, paused: false,
    frame: h.decor.frame.item, fridge: h.decor.fridge.item,
  };
  return true;
}

export function pauseHomeProject(h: Household, paused: boolean) {
  const p = h.project;
  if (!p || p.stage === 2 || paused === p.paused) return false;
  p.paused = paused;
  return true;
}

export function endHomeProject(h: Household, action: "undo" | "release") {
  const p = h.project;
  if (!p || (action === "release" && p.stage !== 2)) return false;
  if (action === "undo") {
    spots.forEach((k, i) => {
      const d = h.decor[k];
      if (i < p.stage && d.allowed && !d.locked && d.item === arrangements[p.idea][k])
        d.item = p[k];
    });
  }
  delete h.project;
  return true;
}

// Called once per household tick, after the usual pause and filming guards.
export function advanceHomeProject(h: Household, mochi: boolean, pochi: boolean) {
  const p = h.project;
  if (!p || p.paused || p.stage === 2) return;
  if (!validHomeProject(h)) {
    endHomeProject(h, "undo");
    return;
  }
  if (p.stage === 0 ? !pochi : !mochi) return;
  const spot = spots[p.stage];
  h.decor[spot].item = arrangements[p.idea][spot];
  p.stage++;
}

export function homeProjectSummary(v: State, lang: Language = "zh"): string {
  const t = local(lang), p = v.household?.project;
  if (!p) {
    switch (homeProjectIdea(v)) {
      case "tea": return t("一起品茶后，Mochi 想把湖光带回家。", "After tea together, Mochi wants a lake view at home.", "二人でお茶を飲んで、Mochi は湖の絵を飾りたいようです。");
      case "art": return t("一起创作后，Pochi 想挂上一片花田。", "After making art together, Pochi wants to hang a meadow print.", "一緒に創作した後、Pochi は花畑の絵を飾りたいようです。");
      case "film": return t("一起看电影后，Mochi 想留住月色。", "After movie time together, Mochi wants to keep the moonlight.", "映画を一緒に見て、Mochi は月明かりを飾りたいようです。");
      case "walk": return t("海岛散步后，Pochi 想挂起湖边的风景。", "After an island walk, Pochi wants a lakeside print.", "島を散歩して、Pochi は湖畔の絵を飾りたいようです。");
      default: return t("一起品茶、创作、看电影或去海岛散步，给家里添点灵感。", "Have tea, make art, see a movie or walk on the island together for inspiration.", "二人でお茶、創作、映画鑑賞、島の散歩をして、模様替えのヒントを見つけよう。");
    }
  }
  if (p.stage === 2) return t("画挂好了。冰箱上的便签旁也有一张小画。", "The print is up. A miniature hangs beside the fridge note.", "絵を飾りました。冷蔵庫のメモの隣にも小さな絵があります。");
  if (p.paused) return t("两位暂时放下了布置。", "Decorating is on hold.", "模様替えはお休み中です。");
  if (!v.speed || v.routine.mode === 2)
    return t("恢复自动生活后，两位会继续布置。", "Resume automatic routines to keep decorating.", "自動生活を再開すると模様替えを続けます。");
  const next = p.stage === 0 ? 1 : 0;
  if (v.people[next].energy < 30) {
    const name = v.people[next].name;
    return t(`等 ${name} 恢复精力后继续。`, `Waiting for ${name} to rest.`, `${name} が元気になるまで待ちます。`);
  }
  return p.stage === 0 ?
    t("下一步，Pochi 在工作室挂画。", "Next, Pochi will hang the studio print.", "次は Pochi がアトリエに絵を飾ります。") :
    t("画挂好了。接下来，Mochi 会在冰箱上贴便签和小画。", "The print is up. Mochi will add a note and a miniature to the fridge.", "絵を飾りました。次は Mochi が冷蔵庫にメモと小さな絵を貼ります。");
}
