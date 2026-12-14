import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const AuthContext = createContext(null);
const TOKEN_KEY = 'transport_token';
const USER_KEY = 'transport_user';
const INACTIVITY_LIMIT_MS = 60 * 60 * 1000;

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch { return null; }
  });

  useEffect(() => {
    if (!token || !user) return undefined;
    let timeoutId;
    const resetTimer = () => {
      window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => logout(), INACTIVITY_LIMIT_MS);
    };
    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((eventName) => window.addEventListener(eventName, resetTimer, { passive: true }));
    resetTimer();
    return () => {
      window.clearTimeout(timeoutId);
      events.forEach((eventName) => window.removeEventListener(eventName, resetTimer));
    };
  }, [token, user]);

  const login = (payload) => {
    localStorage.setItem(TOKEN_KEY, payload.token);
    localStorage.setItem(USER_KEY, JSON.stringify(payload.user));
    setToken(payload.token);
    setUser(payload.user);
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  };

  const updateUser = (updatedUser) => {
    localStorage.setItem(USER_KEY, JSON.stringify(updatedUser));
    setUser(updatedUser);
  };

  useEffect(() => {
    const handleUnauthorized = () => {
      const intendedPath = `${location.pathname}${location.search}${location.hash}`;
      logout();
      if (location.pathname !== '/login') {
        navigate('/login', { replace: true, state: { from: { pathname: intendedPath } } });
      }
    };
    window.addEventListener('routely:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('routely:unauthorized', handleUnauthorized);
  }, [location, navigate]);

  const value = useMemo(() => ({ token, user, login, logout, updateUser, isAuthenticated: Boolean(token && user) }), [token, user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
