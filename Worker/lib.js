// Shared game rules. One global day boundary: America/Chicago.

export const TZ = "America/Chicago";
const DAY_FMT = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function dayKey(offsetDays = 0, now = Date.now()) {
  return DAY_FMT.format(new Date(now + offsetDays * 86400000));
}

// Milliseconds until the next midnight on the Chicago wall clock.
export function msUntilDayEnd(now = Date.now()) {
  const today = dayKey(0, now);
  let lo = 0;
  let hi = 27 * 3600000; // at most 27h across a DST change
  while (hi - lo > 1000) {
    const mid = Math.floor((lo + hi) / 2);
    if (dayKey(0, now + mid) !== today) hi = mid;
    else lo = mid;
  }
  return Math.max(0, hi);
}

export function secondsUntilDayEnd(now = Date.now()) {
  return Math.floor(msUntilDayEnd(now) / 1000);
}

export function countdownLabel(seconds) {
  const mins = Math.max(1, Math.floor(seconds / 60));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h >= 1 ? `${h}h ${m}m left` : `${m}m left`;
}

// ---------- scoring ----------
export function photoBonus(points) {
  return Math.max(5, Math.round(points * 0.5));
}
export function earnedXp(points, photo) {
  return points + (photo ? photoBonus(points) : 0);
}
export function levelForXp(xp) {
  return Math.floor(xp / 250) + 1;
}
export const RANKS = [
  [12, "Legend"],
  [8, "Fearless"],
  [5, "Reckless"],
  [3, "Daredevil"],
  [2, "Challenger"],
  [1, "Novice"],
];
export function rankTitle(level) {
  for (const [min, name] of RANKS) if (level >= min) return name;
  return "Novice";
}

// ---------- deterministic deal hash ----------
export function fnv1a(input) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  h ^= h >>> 16;
  return h >>> 0;
}

export function dealKey(day, userId, dareId) {
  return fnv1a(`${day}:${userId}:${dareId}`);
}

export const DIFFICULTIES = ["Easy", "Medium", "Hard", "Extreme"];
export const CATEGORIES = [
  "Social",
  "Courage",
  "Kindness",
  "Physical",
  "Creative",
  "Adventure",
];
