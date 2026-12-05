"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { ApiError, apiFetch } from "@/lib/api";
import { getToken, removeToken, saveToken } from "@/lib/auth";
import type { User } from "@/lib/types";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  error: string;
  signIn: (token: string, user: User) => void;
  signOut: () => void;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const signOut = useCallback(() => {
    removeToken();
    setUser(null);
    setError("");
    setLoading(false);
  }, []);

  const refreshUser = useCallback(async () => {
    setError("");
    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const response = await apiFetch<User>("/api/users/me");
      setUser(response.data);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        removeToken();
      } else {
        setError("Unable to verify your session. Account features may be unavailable until the API is reachable.");
      }
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const signIn = useCallback((token: string, signedInUser: User) => {
    saveToken(token);
    setUser(signedInUser);
    setError("");
    setLoading(false);
  }, []);

  useEffect(() => {
    void Promise.resolve().then(refreshUser);
  }, [refreshUser]);

  useEffect(() => {
    function syncAuth(event: StorageEvent) {
      if (event.key === "campus_gig_token") {
        void refreshUser();
      }
    }
    function clearInvalidSession() {
      signOut();
    }

    window.addEventListener("storage", syncAuth);
    window.addEventListener("campus-gig-auth-invalid", clearInvalidSession);
    return () => {
      window.removeEventListener("storage", syncAuth);
      window.removeEventListener("campus-gig-auth-invalid", clearInvalidSession);
    };
  }, [refreshUser, signOut]);

  const value = useMemo(
    () => ({ user, loading, error, signIn, signOut, refreshUser }),
    [user, loading, error, signIn, signOut, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return value;
}
