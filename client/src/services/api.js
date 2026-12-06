import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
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
  (err) => {
    const url = err.config?.url || '';
    if (err.response?.status === 401 && localStorage.getItem('mwrms_token') && !url.includes('/auth/login')) {
      localStorage.removeItem('mwrms_token');
      localStorage.removeItem('mwrms_user');
      window.dispatchEvent(new CustomEvent('mwrms:session-expired'));
    }
    return Promise.reject(err);
  }
);

export default api;
