import { useState } from 'react';
import api, { errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext.jsx';
import Alert from '../components/Alert.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import CourseSelect from '../components/CourseSelect.jsx';

export default function Profile() {
  const { user, setUser } = useAuth();
  const [f, setF] = useState({ first_name: user.first_name, last_name: user.last_name, course: user.course || '', year_level: user.year_level || '', phone: user.phone || '' });
  const [pw, setPw] = useState({ current_password: '', new_password: '', confirm: '' });
  const [msg, setMsg] = useState(null);
  const [pwMsg, setPwMsg] = useState(null);

  const save = async (e) => {
    e.preventDefault();
    if (!f.first_name.trim() || !f.last_name.trim()) return setMsg({ type: 'error', text: 'Name fields are required.' });
    try { const r = await api.put('/auth/profile', f); setUser(r.data.data); setMsg({ type: 'success', text: 'Profile updated.' }); }
    catch (err) { setMsg({ type: 'error', text: errMsg(err) }); }
  };
  const changePw = async (e) => {
    e.preventDefault();
    if (pw.new_password !== pw.confirm) return setPwMsg({ type: 'error', text: 'New passwords do not match.' });
    try {
      await api.put('/auth/password', { current_password: pw.current_password, new_password: pw.new_password });
      setPw({ current_password: '', new_password: '', confirm: '' });
      setPwMsg({ type: 'success', text: 'Password changed.' });
    } catch (err) { setPwMsg({ type: 'error', text: errMsg(err) }); }
  };

  return (
    <>
      <div className="page-head"><div><h1>Profile Settings</h1><p className="muted">Manage your basic information.</p></div></div>
      <form className="card" onSubmit={save}>
        <h2>Basic information</h2><Alert msg={msg} />
        <div className="grid-2">
          <label>First name<input value={f.first_name} onChange={(e) => setF({ ...f, first_name: e.target.value })} /></label>
          <label>Last name<input value={f.last_name} onChange={(e) => setF({ ...f, last_name: e.target.value })} /></label>
          <label>Student ID<input value={user.student_id || ''} disabled /></label>
          <label>Email<input value={user.email} disabled /></label>
          <label>Course<CourseSelect value={f.course} onChange={(e) => setF({ ...f, course: e.target.value })} /></label>
          <label>Year level<input value={f.year_level} onChange={(e) => setF({ ...f, year_level: e.target.value })} /></label>
          <label>Phone<input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
        </div>
        <div className="actions"><button className="btn btn-primary">Save changes</button></div>
      </form>
      <form className="card" onSubmit={changePw}>
        <h2>Change password</h2><Alert msg={pwMsg} />
        <div className="grid-2">
          <label>Current password<PasswordInput value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} /></label>
          <span />
          <label>New password<PasswordInput value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} /></label>
          <label>Confirm new password<PasswordInput value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></label>
        </div>
        <div className="actions"><button className="btn btn-primary">Update password</button></div>
      </form>
    </>
  );
}