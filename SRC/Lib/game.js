// Client-side mirror of the game rules in worker/lib.js.
// One global day boundary: America/Chicago.

export const TZ = "America/Chicago";

const dayFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const longFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  weekday: "long",
  month: "long",
  day: "numeric",
});

export function dayKey(offsetDays = 0, now = Date.now()) {
  return dayFmt.format(new Date(now + offsetDays * 86400000));
}

export function secondsUntilDayEnd(now = Date.now()) {
  const today = dayKey(0, now);
  let lo = 0;
  let hi = 27 * 3600000;
  while (hi - lo > 1000) {
    const mid = Math.floor((lo + hi) / 2);
    if (dayKey(0, now + mid) !== today) hi = mid;
    else lo = mid;
  }
  return Math.floor(hi / 1000);
}

export function countdownLabel(seconds) {
  const mins = Math.max(1, Math.floor(seconds / 60));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h >= 1 ? `${h}h ${m}m left` : `${m}m left`;
}

export function longDate(now = Date.now()) {
  return longFmt.format(new Date(now));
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

const RANKS = [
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

export function xpIntoLevel(xp) {
  return xp % 250;
}

export function xpToNextLevel(xp) {
  const into = xp % 250;
  return into === 0 && xp > 0 ? 250 : 250 - into;
}

// ---------- display helpers ----------
export function initials(name) {
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "??";
  return words
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

export function firstName(name) {
  return String(name || "").trim().split(/\s+/).filter(Boolean)[0] || "You";
}

export function relativeTime(iso, now = Date.now()) {
  if (!iso) return "";
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "";
  const diff = Math.max(0, now - then);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    month: "short",
    day: "numeric",
  }).format(new Date(then));
}

// ---------- palette ----------
export const CATEGORIES = ["Social", "Courage", "Kindness", "Physical", "Creative", "Adventure"];
export const DIFFICULTIES = ["Easy", "Medium", "Hard", "Extreme"];

// Tailwind needs literal class names, so every color combination lives here.
export const CATEGORY_CLASS = {
  Social: "border-sky-400/30 bg-sky-400/10 text-sky-300",
  Courage: "border-violet-400/30 bg-violet-400/10 text-violet-300",
  Kindness: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  Physical: "border-rose-400/30 bg-rose-400/10 text-rose-300",
  Creative: "border-pink-400/30 bg-pink-400/10 text-pink-300",
  Adventure: "border-amber-400/30 bg-amber-400/10 text-amber-300",
};

export const DIFFICULTY_CLASS = {
  Easy: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  Medium: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  Hard: "border-red-400/30 bg-red-400/10 text-red-300",
  Extreme: "border-purple-400/30 bg-purple-400/10 text-purple-300",
};

// Light-theme overrides for the colored pills so they stay readable on white.
export const CATEGORY_CLASS_LIGHT = {
  Social: "dark:border-sky-400/30 dark:bg-sky-400/10 dark:text-sky-300 border-sky-600/25 bg-sky-500/10 text-sky-700",
  Courage: "dark:border-violet-400/30 dark:bg-violet-400/10 dark:text-violet-300 border-violet-600/25 bg-violet-500/10 text-violet-700",
  Kindness: "dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-300 border-emerald-600/25 bg-emerald-500/10 text-emerald-700",
  Physical: "dark:border-rose-400/30 dark:bg-rose-400/10 dark:text-rose-300 border-rose-600/25 bg-rose-500/10 text-rose-700",
  Creative: "dark:border-pink-400/30 dark:bg-pink-400/10 dark:text-pink-300 border-pink-600/25 bg-pink-500/10 text-pink-700",
  Adventure: "dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300 border-amber-600/25 bg-amber-500/10 text-amber-700",
};

export const DIFFICULTY_CLASS_LIGHT = {
  Easy: "dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-300 border-emerald-600/25 bg-emerald-500/10 text-emerald-700",
  Medium: "dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300 border-amber-600/25 bg-amber-500/10 text-amber-700",
  Hard: "dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-300 border-red-600/25 bg-red-500/10 text-red-700",
  Extreme: "dark:border-purple-400/30 dark:bg-purple-400/10 dark:text-purple-300 border-purple-600/25 bg-purple-500/10 text-purple-700",
};
