import axios from 'axios';

const rawApiUrl = import.meta.env.VITE_API_URL;
const isLocalApiUrl =
  typeof rawApiUrl === 'string' &&
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(rawApiUrl);
const isBrowserRemote =
  typeof window !== 'undefined' &&
  !['localhost', '127.0.0.1'].includes(window.location.hostname);

export const API_BASE_URL =
  rawApiUrl && !(isLocalApiUrl && isBrowserRemote) ? rawApiUrl : '/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('roxflow_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export async function uploadFile(file: File, folder = 'general'): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', folder);
  const res = await api.post('/files/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.file.url;
}

export async function downloadProtectedFile(url: string, fallbackName: string): Promise<void> {
  const cleanUrl = url.startsWith('/api') ? url.replace(/^\/api/, '') : url;
  const res = await api.get(cleanUrl, { responseType: 'blob' });
  const blobUrl = window.URL.createObjectURL(new Blob([res.data]));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', fallbackName);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}
