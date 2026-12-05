import React, { createContext, useContext, useEffect, useState } from 'react';
import i18n from '../i18n';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('mwrms_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('mwrms_token')));

  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener('mwrms:session-expired', onExpired);
    return () => window.removeEventListener('mwrms:session-expired', onExpired);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('mwrms_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => {
        const fetchedUser = res.data.user;
        setUser(fetchedUser);
        localStorage.setItem('mwrms_user', JSON.stringify(fetchedUser));
        if (fetchedUser?.preferredLanguage && ['en', 'hi', 'mr'].includes(fetchedUser.preferredLanguage)) {
          i18n.changeLanguage(fetchedUser.preferredLanguage);
        }
      })
      .catch(() => {
        setUser(null);
        localStorage.removeItem('mwrms_token');
        localStorage.removeItem('mwrms_user');
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('mwrms_token', res.data.token);
    localStorage.setItem('mwrms_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    if (res.data.user?.preferredLanguage) {
      i18n.changeLanguage(res.data.user.preferredLanguage);
    }
    return res.data.user;
  };

  const register = async ({ name, email, password, phone, smsConsent, preferredLanguage }) => {
    const res = await api.post('/auth/register', {
      name,
      email,
      password,
      phone,
      smsConsent,
      preferredLanguage,
    });
    localStorage.setItem('mwrms_token', res.data.token);
    localStorage.setItem('mwrms_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    if (res.data.user?.preferredLanguage) {
      i18n.changeLanguage(res.data.user.preferredLanguage);
    }
    return res.data.user;
  };

  const updatePreferences = async (payload) => {
    const res = await api.put('/auth/preferences', payload);
    setUser(res.data.user);
    localStorage.setItem('mwrms_user', JSON.stringify(res.data.user));
    if (res.data.user?.preferredLanguage) {
      i18n.changeLanguage(res.data.user.preferredLanguage);
    }
    return res.data.user;
  };

  const logout = () => {
    localStorage.removeItem('mwrms_token');
    localStorage.removeItem('mwrms_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, updatePreferences, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
