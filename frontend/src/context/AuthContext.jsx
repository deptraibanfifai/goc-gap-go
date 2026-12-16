import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { wsService } from '../services/websocket';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('smart_messenger_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('smart_messenger_token') || null);
  const [loading, setLoading] = useState(false);

  const saveSession = (data) => {
    setToken(data.token);
    setUser(data);
    localStorage.setItem('smart_messenger_token', data.token);
    localStorage.setItem('smart_messenger_user', JSON.stringify(data));
    return { success: true, user: data };
  };

  const errorMessage = (error, fallback) => error.response?.data?.message || fallback;

  useEffect(() => {
    if (user && token && user.role !== 'ROLE_ADMIN') {
      wsService.connect(user);
    }
    return () => {
      if (user && user.role !== 'ROLE_ADMIN') {
        wsService.disconnect(user);
      }
    };
  }, [user?.id, user?.role, token]);

  const login = async (username, password) => {
    setLoading(true);
    try {
      const response = await api.post('/auth/login', { username, password });
      const data = response.data;
      return saveSession(data);
    } catch (error) {
      let errorMsg = 'Đăng nhập thất bại. Kiểm tra lại thông tin.';
      if (typeof error.response?.data === 'string') {
        errorMsg = error.response.data;
      } else if (error.response?.data?.message) {
        errorMsg = error.response.data.message;
      } else if (error.response?.data?.error) {
        errorMsg = error.response.data.error;
      } else if (error.message?.includes('VITE_API_BASE_URL')) {
        errorMsg = error.message;
      }
      return {
        success: false,
        message: errorMsg,
      };
    } finally {
      setLoading(false);
    }
  };

  const register = async (username, password, fullName, email) => {
    setLoading(true);
    try {
      await api.post('/auth/register', { username, password, fullName, email });
      return { success: true };
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || 'Đăng ký thất bại. Tên đăng nhập có thể đã tồn tại.',
      };
    } finally {
      setLoading(false);
    }
  };

  const verifyEmail = async (email, code) => {
    setLoading(true);
    try {
      const { data } = await api.post('/auth/register/verify', { email, code });
      return saveSession(data);
    } catch (error) {
      return { success: false, message: errorMessage(error, 'Không xác minh được email.') };
    } finally { setLoading(false); }
  };

  const googleLogin = async (credential) => {
    setLoading(true);
    try {
      const { data } = await api.post('/auth/google', { credential });
      return saveSession(data);
    } catch (error) {
      const message = error.message?.includes('VITE_API_BASE_URL')
        ? error.message
        : errorMessage(error, 'Đăng nhập Google thất bại.');
      return { success: false, message };
    } finally { setLoading(false); }
  };

  const logout = () => {
    if (user) {
      wsService.disconnect(user);
    }
    setUser(null);
    setToken(null);
    localStorage.removeItem('smart_messenger_token');
    localStorage.removeItem('smart_messenger_user');
  };

  const isAdmin = user?.role === 'ROLE_ADMIN';

  const applyProfile = useCallback((data) => {
    setUser(previous => {
      if (!previous || previous.id !== data.id) return previous;
      const updated = { ...previous, ...data };
      localStorage.setItem('smart_messenger_user', JSON.stringify(updated));
      return updated;
    });
  }, []);

  const refreshProfile = useCallback(async () => {
    const { data } = await api.get('/users/me');
    applyProfile(data);
    return data;
  }, [applyProfile]);

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, verifyEmail, googleLogin, logout, isAdmin, refreshProfile, applyProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
