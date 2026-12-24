import { api } from "./api";
import { peek, prefetch, setCache } from "./cache";

export async function fetchToday() {
  // The mission goes first: the hand is dealt around today's mission, so it
  // must already exist when the hand is chosen.
  const missionRes = await api("/ensure-daily", { method: "POST", body: {} });
  const dealRes = await api("/deal-daily", { method: "POST", body: {} });
  const { assignments } = await api("/assignments/today");
  const accepted = assignments.filter((a) => a.kind === "extra" && a.status === "active");
  return {
    player: missionRes.player,
    mission: missionRes.assignment,
    created: !!missionRes.created,
    hand: dealRes.dares,
    bankSize: dealRes.bankSize,
    accepted,
  };
}

export async function fetchBank() {
  const data = await api("/dares");
  return data.dares;
}

export async function fetchFeed() {
  return api("/feed");
}

export async function fetchRanks() {
  return api("/ranks");
}

export async function fetchYou() {
  const [me, completed] = await Promise.all([
    api("/auth/me"),
    api("/assignments/completed"),
  ]);
  if (me.user && !me.player) {
    // A signed-in account without a player record: the layout's error screen
    // handles this as "not registered".
    const err = new Error("This account is signed in, but it isn't a player yet.");
    err.code = "NOT_REGISTERED";
    throw err;
  }
  return {
    player: me.player,
    user: me.user,
    completed: completed.assignments,
  };
}

export const RESOURCES = {
  today: { key: "today", fetcher: fetchToday },
  bank: { key: "bank", fetcher: fetchBank },
  feed: { key: "feed", fetcher: fetchFeed },
  ranks: { key: "ranks", fetcher: fetchRanks },
  you: { key: "you", fetcher: fetchYou },
};

export const PATH_TO_RESOURCE = {
  "/": "today",
  "/dares": "bank",
  "/feed": "feed",
  "/ranks": "ranks",
  "/you": "you",
};

export function warmTab(name) {
  const r = RESOURCES[name];
  if (r) prefetch(r.key, r.fetcher);
}

export function warmAllTabs() {
  Object.keys(RESOURCES).forEach(warmTab);
}

export function warmPath(path) {
  const name = PATH_TO_RESOURCE[path];
  if (name) warmTab(name);
}

export function patchToday(mutator) {
  const cur = peek("today");
  if (cur) setCache("today", mutator(cur));
}
