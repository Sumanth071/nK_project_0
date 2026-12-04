import React, { createContext, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('safetext_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('safetext_token');
    if (!token) {
      setLoading(false);
      return;
    }
    authApi
      .me()
      .then((res) => {
        setUser(res.data);
        localStorage.setItem('safetext_user', JSON.stringify(res.data));
      })
      .catch(() => {
        localStorage.removeItem('safetext_token');
        localStorage.removeItem('safetext_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const res = await authApi.login({ email, password });
    localStorage.setItem('safetext_token', res.data.access_token);
    localStorage.setItem('safetext_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (payload) => {
    const res = await authApi.register(payload);
    localStorage.setItem('safetext_token', res.data.access_token);
    localStorage.setItem('safetext_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = async () => {
    try {
      if (localStorage.getItem('safetext_token')) {
        await authApi.logout();
      }
    } catch {
      // Ignore network errors on logout cleanup
    } finally {
      localStorage.removeItem('safetext_token');
      localStorage.removeItem('safetext_user');
      setUser(null);
    }
  };

  const refreshUser = async () => {
    const res = await authApi.me();
    setUser(res.data);
    localStorage.setItem('safetext_user', JSON.stringify(res.data));
    return res.data;
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
