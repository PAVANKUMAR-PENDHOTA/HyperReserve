import axios from 'axios';
import { useAuthStore } from '../stores/authStore';

const baseURL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');

export const http = axios.create({
  baseURL: `${baseURL}/api`,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
});

http.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = String(error?.config?.url || '');
    if (status === 401 && !url.includes('/auth/login') && !url.includes('/auth/register')) {
      useAuthStore.getState().logout();
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('hyperreserve:session-expired'));
    }
    return Promise.reject(error);
  },
);

export function getApiError(error: unknown, fallback = 'Something went wrong. Please try again.') {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data;
    return body?.detail || body?.message || body?.title || body?.error || error.message || fallback;
  }
  return error instanceof Error ? error.message : fallback;
}
