import axios from 'axios';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api' });

api.interceptors.request.use((cfg) => {
  const token = localStorage.getItem('docuflow_token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const onLogin = err.config?.url?.includes('/auth/login');
    if (err.response?.status === 401 && !onLogin) {
      localStorage.removeItem('docuflow_token');
      if (!window.location.pathname.includes('login')) window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export const errMsg = (e) =>
  e.response?.data?.errors?.[0]?.message || e.response?.data?.message || 'Something went wrong. Please try again.';

export async function downloadDocument(id, name) {
  const res = await api.get(`/classifications/${id}/download`, { responseType: 'blob' });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export default api;