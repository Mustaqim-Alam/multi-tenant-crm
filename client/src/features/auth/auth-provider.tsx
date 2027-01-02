"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, refreshAccessToken, setAccessToken } from "@/lib/api-client";
import type { Me } from "@/types/api";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

type AuthContextValue = {
  status: AuthStatus;
  me: Me | null;
  can: (permission: string) => boolean;
  startSession: (accessToken: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [me, setMe] = useState<Me | null>(null);
  const queryClient = useQueryClient();

  const loadMe = useCallback(async () => {
    try {
      setMe(await api<Me>("/auth/me"));
      setStatus("authenticated");
    } catch {
      setAccessToken(null);
      setMe(null);
      setStatus("unauthenticated");
      queryClient.clear();
    }
  }, [queryClient]);

  //On the page load the in-memory token is gone, so swap the refresh cookie for a new one
  useEffect(() => {
    refreshAccessToken().then((token) => {
      if (token) loadMe();
      else setStatus("unauthenticated");
    });
  }, [loadMe]);

  //called after loggin, select-org, signup and accept-invite
  const startSession = useCallback(
    async (token: string) => {
      // New session (maybe another user or org): drop the old cached data so
      // pages never show the previous org's members, leads, ...
      queryClient.clear();
      setAccessToken(token);
      await loadMe();
    },
    [loadMe, queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      setAccessToken(null);
      setMe(null);
      setStatus("unauthenticated");
    }
  }, []);

  // can("leads.create") -> show or hide buttons by permission
  const can = useCallback(
    (permission: string) => me?.permissions.includes(permission) ?? false,
    [me],
  );

  return (
    <AuthContext.Provider value={{ status, me, can, startSession, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
