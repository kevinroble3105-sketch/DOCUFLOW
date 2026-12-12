import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext.jsx';
import { fmtDate } from '../services/format';
import Alert from '../components/Alert.jsx';
import CourseSelect from '../components/CourseSelect.jsx';

export default function SubmitRequest() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [types, setTypes] = useState([]);
  const [f, setF] = useState({
    document_type_id: '', student_id_number: user.student_id || '', course: user.course || '',
    year_level: user.year_level || '', purpose: '', additional_details: ''
  });
  const [file, setFile] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get('/document-types').then((r) => setTypes(r.data.data)); }, []);
  const selected = types.find((t) => String(t.id) === String(f.document_type_id));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!f.document_type_id) return setMsg({ type: 'error', text: 'Please choose a document type.' });
    if (!f.student_id_number.trim() || !f.course.trim() || !f.year_level.trim()) return setMsg({ type: 'error', text: 'Student ID, course and year level are required.' });
    if (f.purpose.trim().length < 3) return setMsg({ type: 'error', text: 'Please state the purpose of your request.' });
    if (selected?.requires_upload && !file) return setMsg({ type: 'error', text: `${selected.name} requires a supporting file.` });
    if (file && file.size > 5 * 1024 * 1024) return setMsg({ type: 'error', text: 'File must be 5 MB or smaller.' });

    const data = new FormData();
    Object.entries(f).forEach(([k, v]) => data.append(k, v));
    if (file) data.append('file', file);
    setBusy(true);
    try {
      const res = await api.post('/requests', data);
      nav(`/requests/${res.data.data.id}`);
    } catch (err) {
      setMsg({ type: 'error', text: errMsg(err) });
    } finally { setBusy(false); }
  };

  return (
    <>
      <div className="page-head"><div><h1>Submit a document request</h1><p className="muted">Choose a document and tell us why you need it.</p></div></div>
      <Alert msg={msg} onClose={() => setMsg(null)} />
      <form className="card" onSubmit={submit} noValidate>
        <h2>1. Document type</h2>
        <div className="type-grid">
          {types.map((t) => (
            <label key={t.id} className={`type-card ${String(f.document_type_id) === String(t.id) ? 'selected' : ''}`}>
              <input type="radio" name="type" value={t.id} checked={String(f.document_type_id) === String(t.id)} onChange={set('document_type_id')} />
              <strong>{t.name}</strong><small>{t.description}</small>
              {t.requires_upload ? <em>Supporting file required</em> : null}
            </label>
          ))}
        </div>

        <h2>2. Your details</h2>
        <div className="grid-2">
          <label>Name<input value={`${user.first_name} ${user.last_name}`} disabled /></label>
          <label>Submission date<input value={fmtDate(new Date())} disabled /></label>
          <label>Student ID *<input value={f.student_id_number} onChange={set('student_id_number')} /></label>
          <label>Course *<CourseSelect value={f.course} onChange={set('course')} /></label>
          <label>Year level *
            <select value={f.year_level} onChange={set('year_level')}>
              <option value="">Select…</option>
              {['1st Year', '2nd Year', '3rd Year', '4th Year'].map((y) => <option key={y}>{y}</option>)}
            </select>
          </label>
          <label>Purpose of request *<input value={f.purpose} onChange={set('purpose')} placeholder="e.g. Scholarship application" maxLength={255} /></label>
        </div>
        <label>Additional details<textarea rows="3" value={f.additional_details} onChange={set('additional_details')} maxLength={2000} /></label>

        <h2>3. Supporting file {selected?.requires_upload ? '*' : '(optional)'}</h2>
        <label>PDF, DOCX, TXT, JPG or PNG · max 5 MB
          <input type="file" accept=".pdf,.docx,.txt,.jpg,.jpeg,.png" onChange={(e) => setFile(e.target.files[0] || null)} />
        </label>
        <p className="muted small">Uploaded files are automatically analysed so the registrar can verify their category.</p>

        <div className="actions"><button className="btn btn-primary" disabled={busy}>{busy ? 'Submitting…' : 'Submit request'}</button></div>
      </form>
    </>
  );
}