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
function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export async function downloadSharedFile(id, name) {
  const res = await api.get(`/files/${id}/download`, { responseType: 'blob' });
  saveBlob(res.data, name);
}

/** Opens PDFs, images and text files in a new tab (the request needs the auth header, so we go through a blob). */
export async function viewSharedFile(id) {
  const tab = window.open('', '_blank'); // open synchronously so popup blockers allow it
  try {
    const res = await api.get(`/files/${id}/download`, { params: { inline: 1 }, responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    if (tab) tab.location.href = url; else window.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) {
    if (tab) tab.close();
    throw e;
  }
}

export const canPreview = (mime) => ['application/pdf', 'image/jpeg', 'image/png', 'text/plain'].includes(mime);
export default api;
