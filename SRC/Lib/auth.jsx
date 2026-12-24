import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, setToken } from "./api";
import { clearCache } from "./cache";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // undefined = still checking, null = signed out, object = signed in
  const [user, setUser] = useState(undefined);
  const [player, setPlayer] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const data = await api("/auth/me");
      if (!data.user) setToken("");
      setUser(data.user || null);
      setPlayer(data.player || null);
      return data.user || null;
    } catch {
      setUser(null);
      setPlayer(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let alive = true;
    api("/auth/me")
      .then((data) => {
        if (!alive) return;
        // A token that no longer works is worse than none: drop it.
        if (!data.user) setToken("");
        setUser(data.user || null);
        setPlayer(data.player || null);
      })
      .catch(() => {
        if (!alive) return;
        setUser(null);
        setPlayer(null);
      });
    return () => {
      alive = false;
    };
  }, []);

  const signIn = useCallback((nextUser, token = "") => {
    if (token) setToken(token);
    clearCache();
    setUser(nextUser);
    setPlayer(null);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST", body: {} });
    } catch {
      /* signing out locally still matters more than the network round trip */
    }
    setToken("");
    clearCache();
    setUser(null);
    setPlayer(null);
  }, []);

  const updatePlayer = useCallback((next) => {
    setPlayer(next);
  }, []);

  const value = useMemo(
    () => ({ user, player, ready: user !== undefined, refresh, signIn, signOut, updatePlayer }),
    [user, player, refresh, signIn, signOut, updatePlayer]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
