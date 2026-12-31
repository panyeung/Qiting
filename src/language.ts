// Ordering matches the nine existing shared activity counters in version 3 saves.
export const interests = [
  "读书", "用餐", "电影", "游戏", "露天汤", "睡眠", "创作", "品茶", "内汤",
];
export const languages = ["zh","en","ja"] as const;
export type Language = typeof languages[number];

export function local(lang: Language) {
  return (zh: string, en: string, ja: string) => lang === "en" ? en : lang === "ja" ? ja : zh;
}

export const vocabulary = {
  en: {
    hobbies: ["reading","meals","movies","games","hot springs","sleep","art","tea","baths"],
    together: ["On the sofa","Dinner together","Movie night","Playing together","At the springs","Bedtime","Creating together","Tea together","At the baths"],
    walks: ["Pine path","Flower field","Bamboo falls","Lakeside","Lighthouse","Island"],
    thoughts: ["A few pages would be nice.","Time for a bite.","I wonder what’s showing.","One more round?","A soak in the open air sounds good.","A little nap would help.","I have an idea to try.","The tea smells lovely.","I could use a warm bath."],
  },
  ja: {
    hobbies: ["読書","食事","映画","ゲーム","露天風呂","睡眠","創作","お茶","内湯"],
    together: ["ソファで一緒に","ふたりで夕食","映画鑑賞","一緒にゲーム","露天風呂","おやすみ","一緒に創作","お茶の時間","檜の湯"],
    walks: ["松の小道","東の花畑","竹林の滝","湖畔","灯台","島"],
    thoughts: ["少し本を読みたいな。","何か食べよう。","今日は何を観ようかな。","もう一回遊ぼうかな。","露天風呂に入りたいな。","少し眠ろう。","いいことを思いついたよ。","お茶のいい香り。","お風呂で温まろう。"],
  },
};
