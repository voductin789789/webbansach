import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import type { User } from '../types';
import { currentSession, isCurrentSession, renewSession, type RequestSession } from '../api/session';
import { api } from '../api/httpClient';

interface AuthContextType {
  user: User | null;
  token: string | null;
  session: RequestSession;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (userData: User, token: string) => void;
  logout: () => Promise<boolean>;
  clearCurrentSession: () => void;
  updateUser: (data: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// sessionStorage tách phiên đăng nhập giữa các tab cùng localhost:5173.
// KHÔNG tự chuyển token từ localStorage: token cũ được chia sẻ giữa các tab.
const TOKEN_KEY = 'access_token';
const USER_KEY = 'auth_user';
function saveUser({ id, name, email, role }: User) {
  sessionStorage.setItem(USER_KEY, JSON.stringify({ id, name, email, role }));
}
function readSession(): {user: User | null; token: string | null} {
  try {
    const token = sessionStorage.getItem(TOKEN_KEY);
    const raw = sessionStorage.getItem(USER_KEY);
    if (!token || !raw) return { user: null, token: null };
    const user = JSON.parse(raw) as User;
    if (!user || !user.id || typeof user.role !== 'string') return { user: null, token: null };
    const role = user.role.toLowerCase();
    if (role !== 'customer' && role !== 'admin') return { user: null, token: null };
    return { user: { ...user, id: String(user.id), role }, token };
  } catch {
    return { user: null, token: null };
  }
}
function clearSession() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [initial] = useState(readSession);
  const [user, setUser] = useState<User | null>(initial.user);
  const [token, setToken] = useState<string | null>(initial.token);
  const [session, setSession] = useState(currentSession);

  const login = (userData: User, newToken: string) => {
    // Ghi ngay để interceptor dùng đúng JWT với request tiếp theo.
    saveUser(userData);
    sessionStorage.setItem(TOKEN_KEY, newToken);
    setSession(renewSession());
    setUser(userData);
    setToken(newToken);
  };

  const clearCurrentSession = () => {
    if (!isCurrentSession(session)) return;
    clearSession();
    setSession(renewSession());
    setUser(null);
    setToken(null);
  };

  const logout = async () => {
    if (!isCurrentSession(session) || !session.token) return false;
    try {
      await api.post('/auth/logout', undefined, { bookstoreSession: session });
      if (!isCurrentSession(session)) return false;
      clearCurrentSession();
      return true;
    } catch { return false; }
  };

  const updateUser = (data: Partial<User>) => {
    setUser(prev => {
      if (!prev || !isCurrentSession(session)) return prev;
      // Profile responses must not replace the normalized session identity.
      const next = { ...prev, ...data, id: prev.id, email: prev.email, role: prev.role };
      saveUser(next);
      return next;
    });
  };

  // 401 từ một API có JWT: đóng phiên ở đúng tab đang gọi API.
  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
      setSession(renewSession());
      setUser(null);
      setToken(null);
    };
    window.addEventListener('bookstore:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('bookstore:unauthorized', handleUnauthorized);
  }, []);

  return <AuthContext.Provider value={{
    user, token, session,
    isAuthenticated: Boolean(user && token),
    isAdmin: user?.role?.toLowerCase() === 'admin',
    login, logout, clearCurrentSession, updateUser
  }}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải được sử dụng bên trong AuthProvider');
  return ctx;
};
export default AuthProvider;
