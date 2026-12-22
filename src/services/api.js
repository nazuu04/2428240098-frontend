import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL
    || (import.meta.env.DEV ? 'http://localhost:3000' : '/api'),
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('klinik-sehat-token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url || '';
    const isAuthRequest = /\/auth\/(login|register)/.test(requestUrl);
    if (error.response?.status === 401 && !isAuthRequest) {
      window.dispatchEvent(new CustomEvent('klinik:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export default api;