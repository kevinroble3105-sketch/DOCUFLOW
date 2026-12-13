import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { errMsg } from '../services/api';
import Alert from '../components/Alert.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password) return setMsg({ type: 'error', text: 'Please enter your email and password.' });
    setBusy(true);
    try {
      const u = await login(form.email, form.password);
      nav(u.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setMsg({ type: 'error', text: errMsg(err) });
    } finally { setBusy(false); }
  };
// 
  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit} noValidate>
        <div className="auth-brand">📑 DocuFlow</div>
        <h1>Welcome back</h1>
        <p className="muted">Sign in to request and track your school documents.</p>
        <Alert msg={msg} />
        <label>Email<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" /></label>
        <label>Password<PasswordInput value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="current-password" /></label>
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="auth-foot">
          No account? <Link to="/register">Register</Link>
        </p>
      </form>
    </div>
  );
}