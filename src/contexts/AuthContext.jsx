import { useCallback, useEffect, useState } from "react";
import { AuthContext } from "./useAuth";

import { api, refreshAccessToken, setAccessToken } from "../lib/api";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const result = await refreshAccessToken();

        if (active) {
          setUser(result.user);
        }
      } catch {
        if (active) {
          setAccessToken(null);
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    restoreSession();

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const response = await api.post("/auth/login", credentials);
    const { user: loggedInUser, accessToken } = response.data;

    setAccessToken(accessToken);
    setUser(loggedInUser);

    return loggedInUser;
  }, []);

  const register = useCallback(async (details) => {
    const response = await api.post("/auth/register", details);
    const { user: registeredUser, accessToken } = response.data;

    setAccessToken(accessToken);
    setUser(registeredUser);

    return registeredUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
