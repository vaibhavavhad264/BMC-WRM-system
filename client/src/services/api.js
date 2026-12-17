import axios from 'axios';

const rawBase = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
const baseURL = rawBase ? (rawBase.endsWith('/api') ? rawBase : `${rawBase}/api`) : '/api';

const api = axios.create({
  baseURL,
  timeout: 45000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('mwrms_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const config = err.config || {};
    const url = config.url || '';

    // Single automatic retry for idempotent GET requests during free-tier cold starts
    const status = err.response?.status;
    const isTransientWakeError =
      config.method === 'get' &&
      !config._retriedWake &&
      (!err.response || status === 502 || status === 503 || status === 504 || err.code === 'ECONNABORTED');

    if (isTransientWakeError) {
      config._retriedWake = true;
      await new Promise((resolve) => setTimeout(resolve, 2000));
      return api.request(config);
    }

    if (status === 401 && localStorage.getItem('mwrms_token') && !url.includes('/auth/login')) {
      localStorage.removeItem('mwrms_token');
      localStorage.removeItem('mwrms_user');
      window.dispatchEvent(new CustomEvent('mwrms:session-expired'));
    }
    return Promise.reject(err);
  }
);

export default api;
