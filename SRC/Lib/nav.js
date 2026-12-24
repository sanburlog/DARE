import { Compass, Flame, Trophy, User, Users } from "lucide-react";

export const NAV = [
  { path: "/", label: "Today", icon: Flame },
  { path: "/dares", label: "Dares", icon: Compass },
  { path: "/feed", label: "Feed", icon: Users },
  { path: "/ranks", label: "Ranks", icon: Trophy },
  { path: "/you", label: "You", icon: User },
];

export function isNavActive(pathname, path) {
  if (path === "/") return pathname === "/";
  return pathname === path || pathname.startsWith(`${path}/`);
}
