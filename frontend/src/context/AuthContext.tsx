import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { AuthUser, UserRole } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string, expectedRole?: UserRole) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    try {
      const token = localStorage.getItem('roxflow_token');
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }
      const res = await api.get('/auth/me');
      const u = res.data.user;
      setUser({
        id: u._id || u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        clientId: u.clientId,
        phone: u.phone,
        designation: u.designation,
      });
    } catch {
      localStorage.removeItem('roxflow_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (email: string, password: string, expectedRole?: UserRole) => {
    const res = await api.post('/auth/login', { email, password, expectedRole });
    if (res.data?.token) {
      localStorage.setItem('roxflow_token', res.data.token);
    }
    const loggedUser = res.data.user as AuthUser;
    setUser(loggedUser);
    return loggedUser;
  };

  const logout = async () => {
    localStorage.removeItem('roxflow_token');
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network error on logout
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
