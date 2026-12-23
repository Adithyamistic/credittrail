import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [consents, setConsents] = useState([]);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.me();
      setUser(res.data.user);
      setConsents(res.data.consents || []);
    } catch {
      setUser(null);
      setConsents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (credentials) => {
    const res = await api.login(credentials);
    setUser(res.data.user);
    setConsents(res.data.consents || []);
    return res.data.user;
  };

  const register = async (payload) => {
    const res = await api.register(payload);
    setUser(res.data.user);
    setConsents(res.data.consents || []);
    return res.data.user;
  };

  const logout = async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
      setConsents([]);
    }
  };

  const loadDemoData = async () => {
    const res = await api.loadDemo();
    await refreshUser();
    return res.data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        consents,
        loading,
        login,
        register,
        logout,
        refreshUser,
        loadDemoData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
