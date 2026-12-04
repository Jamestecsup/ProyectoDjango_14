import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { authService } from "../services/authService";
import { clearAuth, readAuth, writeAuth } from "../services/authStorage";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => readAuth());
  const [loading, setLoading] = useState(() => Boolean(readAuth()?.token));

  // Rehydrate the identity from the token once, so a page reload keeps the
  // session without asking the user to sign in again.
  useEffect(() => {
    if (!auth?.token) {
      setLoading(false);
      return undefined;
    }

    let active = true;
    authService
      .me()
      .then((user) => {
        if (!active) return;
        const next = { token: auth.token, user };
        writeAuth(next);
        setAuth(next);
      })
      .catch(() => {
        if (!active) return;
        clearAuth();
        setAuth(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // This effect is intentionally tied to the first mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearAuth();
      setAuth(null);
    };
    window.addEventListener("auth:logout", handleUnauthorized);
    return () => window.removeEventListener("auth:logout", handleUnauthorized);
  }, []);

  const login = useCallback(async (username, password) => {
    const data = await authService.login(username, password);
    const next = { token: data.token, user: data.user };
    writeAuth(next);
    setAuth(next);
    setLoading(false);
    return next;
  }, []);

  const logout = useCallback(() => {
    clearAuth();
    setAuth(null);
    setLoading(false);
  }, []);

  const value = useMemo(
    () => ({
      user: auth?.user ?? null,
      token: auth?.token ?? null,
      isAuthenticated: Boolean(auth?.token),
      loading,
      login,
      logout,
    }),
    [auth, loading, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
