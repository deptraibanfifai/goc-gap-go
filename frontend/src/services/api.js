import axios from 'axios';
import { API_BASE_URL, API_CONFIGURATION_ERROR } from './backendConfig.js';

const api = axios.create({
  // In production this points directly at the public backend. Without the
  // variable, local Vite development continues through vite.config.js's proxy.
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor đính kèm JWT token vào header của mọi request
api.interceptors.request.use(
  (config) => {
    if (API_CONFIGURATION_ERROR) return Promise.reject(new Error(API_CONFIGURATION_ERROR));
    const token = localStorage.getItem('smart_messenger_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor xử lý lỗi 401 Unauthorized (hết hạn token)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('smart_messenger_token');
      localStorage.removeItem('smart_messenger_user');
      if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
