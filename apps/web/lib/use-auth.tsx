"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { client } from "@/lib/api";
import { apiErrorMessage } from "@/lib/api-error";
import type { components } from "@packages/api-client";
import type { Permission } from "@/lib/permissions";

export type User = components["schemas"]["UserRead"];

interface AuthContextType {
  user: User | null;
  loading: boolean;
  /** Whether the logged-in person's role holds this key (for hiding menus and buttons). */
  can: (permission: Permission) => boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  refresh: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const router = useRouter();

  const fetchCurrentUser = useCallback(async (): Promise<boolean> => {
    try {
      const { data } = await client.GET("/api/v1/auth/me");
      if (data && data.data) {
        setUser(data.data);
        return true;
      }
    } catch {
      // Silently fail when unauthenticated
    }
    setUser(null);
    return false;
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      await fetchCurrentUser();
      if (mounted) setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [fetchCurrentUser]);

  const login = useCallback(
    async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
      try {
        const { data, error, response } = await client.POST("/api/v1/auth/login", {
          body: { email, password },
        });

        if (response.ok && data && data.data) {
          setUser(data.data.user);
          return { success: true };
        }

        return {
          success: false,
          error: apiErrorMessage(error, "Invalid email or password."),
        };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Network error during login.";
        return { success: false, error: msg };
      }
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await client.POST("/api/v1/auth/logout", {});
    } finally {
      setUser(null);
      router.push("/admin/login");
    }
  }, [router]);

  const refresh = useCallback(async (): Promise<boolean> => {
    try {
      const { data, response } = await client.POST("/api/v1/auth/refresh", {});
      if (response.ok && data && data.data) {
        setUser(data.data.user);
        return true;
      }
    } catch {
      // Refresh failed
    }
    setUser(null);
    return false;
  }, []);

  const can = useCallback(
    (permission: Permission) => Boolean(user?.permissions?.includes(permission)),
    [user]
  );

  return (
    <AuthContext.Provider value={{ user, loading, can, login, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

