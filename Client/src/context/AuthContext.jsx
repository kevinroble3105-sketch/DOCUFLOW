import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!localStorage.getItem('docuflow_token')) { setLoading(false); return; }
    api.get('/auth/me')
      .then((r) => setUser(r.data.data))
      .catch(() => localStorage.removeItem('docuflow_token'))
      .finally(() => setLoading(false));
  }, []);

  const store = (res) => {
    localStorage.setItem('docuflow_token', res.data.data.token);
    setUser(res.data.data.user);
    return res.data.data.user;
  };
  const login = async (email, password, portal) => store(await api.post('/auth/login', { email, password, portal }));
  const register = async (form) => store(await api.post('/auth/register', form));
  const logout = () => { localStorage.removeItem('docuflow_token'); setUser(null); };

  return <Ctx.Provider value={{ user, loading, login, register, logout, setUser }}>{children}</Ctx.Provider>;
}