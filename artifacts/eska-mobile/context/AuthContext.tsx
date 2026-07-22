import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  api,
  clearSession,
  initSessionFromStorage,
  registerSessionExpiredHandler,
} from "@/lib/api";
import { User } from "@/lib/types";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  sessionExpired: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  const handleSessionExpired = useCallback(() => {
    setUser(null);
    setSessionExpired(true);
  }, []);

  useEffect(() => {
    const unregister = registerSessionExpiredHandler(handleSessionExpired);
    return unregister;
  }, [handleSessionExpired]);

  const fetchUser = useCallback(async () => {
    try {
      const me = await api.get<User>("/user");
      setUser(me);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    initSessionFromStorage().then(() => fetchUser());
  }, [fetchUser]);

  const login = useCallback(async (username: string, password: string) => {
    // Server returns the user in the login response body.
    // _sessionCookie is stripped by api.ts and stored; no extra /user call needed.
    const me = await api.post<User>("/login", { username, password });
    setSessionExpired(false);
    setUser(me);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/logout");
    } finally {
      await clearSession();
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, sessionExpired, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
