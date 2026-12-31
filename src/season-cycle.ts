import type { State } from "./life";
import { local, type Language } from "./language";

// One clear opening for the pond lanterns, followed by three weather periods.
// Index rows by the normal estate seasons (1 spring … 4 winter).
const sky = [
  [0, 1, 0, 1],
  [0, 0, 1, 0],
  [0, 1, 0, 0],
  [0, 2, 2, 0],
];
const interval = 180;
export const seasonCycleSeconds = sky[0].length * interval;

export function currentSeason(v: State, now = new Date()) {
  return v.season || Math.floor(((now.getMonth() + 10) % 12) / 3) + 1;
}

export function lanternFestival(v: State) {
  return v.weatherClock !== undefined && v.weatherClock < interval;
}

export function setFixedWeather(v: State, weather: number) {
  if (![0, 1, 2].includes(weather)) return;
  delete v.weatherClock;
  v.weather = weather;
}

export function setSeasonCycle(v: State, enabled: boolean) {
  if (!enabled) return setFixedWeather(v, v.weather);
  v.weatherClock = 0;
  v.weather = 0;
}

export function syncSeason(v: State, now = new Date()) {
  if (v.weatherClock !== undefined) {
    const period = Math.floor(v.weatherClock / interval);
    v.weather = sky[currentSeason(v, now) - 1][period];
  }
}

// Use only the time actually simulated in the live garden. Loading a save,
// walking on the island or replaying an absence cannot miss the festival.
export function advanceSeasonCycle(v: State, seconds: number, held = false, now = new Date()) {
  if (v.weatherClock === undefined || held || !v.speed || v.routine.mode === 2 ||
      !Number.isFinite(seconds) || seconds <= 0) return false;
  const previous = v.weather;
  v.weatherClock = (v.weatherClock + seconds) % seasonCycleSeconds;
  syncSeason(v, now);
  return previous !== v.weather;
}

export function seasonOutlook(v: State, lang: Language, now = new Date()) {
  const say = local(lang);
  const index = currentSeason(v, now) - 1;
  const seasons = [say("春","Spring","春"), say("夏","Summer","夏"),
    say("秋","Autumn","秋"), say("冬","Winter","冬")];
  const skies = [say("晴","Clear","晴れ"), say("雨","Rain","雨"), say("雪","Snow","雪")];
  const season = seasons[index], weather = skies[v.weather];
  const clock = v.weatherClock;
  if (clock === undefined)
    return { enabled:false, season, weather, forecast:"", festival:"" };

  const festival = lanternFestival(v) ? [
    say("樱花灯会", "Blossom lanterns", "桜の灯り"),
    say("流萤灯会", "Firefly lanterns", "蛍の灯り"),
    say("红叶灯会", "Maple lanterns", "紅葉の灯り"),
    say("雪晶灯会", "Snow lanterns", "雪の灯り"),
  ][index] : "";
  const row = sky[index];
  let next = Math.floor(clock / interval) + 1;
  while (row[next % row.length] === v.weather && next < row.length * 2) next++;
  const nextSky = skies[row[next % row.length]];
  const left = Math.ceil(next * interval - clock);
  const forecast = say(
    left + " 个模拟秒后转" + nextSky,
    nextSky + " in " + left + " simulated seconds",
    "庭の時間であと" + left + "秒で" + nextSky,
  );
  return { enabled:true, season, weather, forecast, festival };
}

export function cycleNote(v: State, lang: Language, held: boolean) {
  const say = local(lang);
  const { enabled, season, weather, forecast, festival } = seasonOutlook(v, lang);
  if (!enabled) return say(
    "开启后先赏三分钟水灯，再随季节变天。灯会每十二个模拟分钟一次。",
    "Start with three minutes of pond lanterns. Seasonal weather follows. Lanterns return every 12 simulated minutes.",
    "最初の3分間は池に灯りが浮かび、季節に沿って天気が変わります。灯りは庭の時間で12分ごとに戻ります。",
  );
  const remaining = Math.ceil((festival ? interval : seasonCycleSeconds) - v.weatherClock);
  const event = festival || say("下次灯会", "Next lanterns", "次の灯り");
  const countdown = say(
    "还有 " + remaining + " 个模拟秒",
    remaining + " simulated seconds left",
    "庭の時間であと" + remaining + "秒",
  );
  const paused = held || !v.speed || v.routine.mode === 2;
  return [
    season + " · " + weather,
    paused ? say("轮转暂停", "Cycle paused", "天気の変化を一時停止中") : forecast,
    "\n" + event + " · " + countdown,
  ].join("　");
}
