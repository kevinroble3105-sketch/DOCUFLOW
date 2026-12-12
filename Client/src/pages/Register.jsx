import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { errMsg } from '../services/api';
import Alert from '../components/Alert.jsx';
import CourseSelect from '../components/CourseSelect.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

const YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year'];

export default function Register() {
  const { user, register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ student_id: '', first_name: '', last_name: '', email: '', phone: '', course: '', year_level: '', password: '', confirm: '' });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    const required = ['student_id', 'first_name', 'last_name', 'email', 'course', 'year_level', 'password'];
    if (required.some((k) => !f[k].trim())) return setMsg({ type: 'error', text: 'Please fill in all required fields.' });
    if (f.password.length < 8 || !/[A-Za-z]/.test(f.password) || !/\d/.test(f.password))
      return setMsg({ type: 'error', text: 'Password must be 8+ characters with a letter and a number.' });
    if (f.password !== f.confirm) return setMsg({ type: 'error', text: 'Passwords do not match.' });
    setBusy(true);
    try {
      const { confirm, ...payload } = f; // eslint-disable-line no-unused-vars
      await register(payload);
      nav('/dashboard');
    } catch (err) {
      setMsg({ type: 'error', text: errMsg(err) });
    } finally { setBusy(false); }
  };

  return (
    <div className="auth-page">
      <form className="auth-card wide" onSubmit={submit} noValidate>
        <div className="auth-brand">📑 DocuFlow</div>
        <h1>Create your account</h1>
        <p className="muted">Register with your student details to start requesting documents.</p>
        <Alert msg={msg} />
        <div className="grid-2">
          <label>First name *<input value={f.first_name} onChange={set('first_name')} /></label>
          <label>Last name *<input value={f.last_name} onChange={set('last_name')} /></label>
          <label>Student ID *<input value={f.student_id} onChange={set('student_id')} placeholder="2023-00123" /></label>
          <label>Phone<input value={f.phone} onChange={set('phone')} /></label>
          <label>Course *<CourseSelect value={f.course} onChange={set('course')} /></label>
          <label>Year level *
            <select value={f.year_level} onChange={set('year_level')}>
              <option value="">Select…</option>
              {YEARS.map((y) => <option key={y}>{y}</option>)}
            </select>
          </label>
        </div>
        <label>Email *<input type="email" value={f.email} onChange={set('email')} /></label>
        <div className="grid-2">
          <label>Password *<PasswordInput value={f.password} onChange={set('password')} autoComplete="new-password" /></label>
          <label>Confirm password *<PasswordInput value={f.confirm} onChange={set('confirm')} autoComplete="new-password" /></label>
        </div>
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
        <p className="auth-foot">Already registered? <Link to="/login">Sign in</Link></p>
      </form>
    </div>
  );
}