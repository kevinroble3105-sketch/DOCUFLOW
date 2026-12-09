import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { downloadDocument, errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext.jsx';
import { fmtDate, fmtDateTime, fmtSize, STATUSES } from '../services/format';
import StatusBadge from '../components/StatusBadge.jsx';
import StatusTracker from '../components/StatusTracker.jsx';
import Alert from '../components/Alert.jsx';

export default function RequestDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [r, setR] = useState(null);
  const [msg, setMsg] = useState(null);
  const [status, setStatus] = useState('');
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api.get(`/requests/${id}`)
    .then((res) => { setR(res.data.data); setStatus(res.data.data.status); })
    .catch((e) => setMsg({ type: 'error', text: errMsg(e) })), [id]);
  useEffect(() => { load(); }, [load]);

  const run = async (fn, okText) => {
    setBusy(true);
    try { await fn(); setMsg({ type: 'success', text: okText }); setRemarks(''); await load(); }
    catch (e) { setMsg({ type: 'error', text: errMsg(e) }); } finally { setBusy(false); }
  };
  const update = () => run(() => api.patch(`/requests/${id}/status`, { status, remarks }), 'Status updated. The student was notified.');
  const approve = () => run(() => api.post(`/requests/${id}/approve`, { remarks }), 'Request approved.');
  const reject = () => {
    if (!remarks.trim()) return setMsg({ type: 'error', text: 'Enter a rejection reason in the remarks box first.' });
    return run(() => api.post(`/requests/${id}/reject`, { remarks }), 'Request rejected.');
  };
  const upload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    run(() => api.post(`/requests/${id}/documents`, fd), 'File uploaded.');
    e.target.value = '';
  };

  if (!r) return msg ? <Alert msg={msg} /> : <p className="muted">Loading…</p>;
  const back = isAdmin ? '/admin/requests' : '/requests';

  return (
    <>
      <div className="page-head">
        <div><Link to={back} className="muted">← Back</Link><h1>Request #{r.id}: {r.document_type}</h1></div>
        <StatusBadge status={r.status} />
      </div>
      <Alert msg={msg} onClose={() => setMsg(null)} />
      <div className="card"><h2>Progress</h2><StatusTracker status={r.status} />
        {r.admin_remarks && <p className="remarks"><strong>Registrar remarks:</strong> {r.admin_remarks}</p>}</div>

      <div className="two-col">
        <div className="card">
          <h2>Request details</h2>
          <dl className="details">
            <dt>Student</dt><dd>{r.first_name} {r.last_name}</dd>
            <dt>Student ID</dt><dd>{r.student_id_number}</dd>
            <dt>Course / Year</dt><dd>{r.course} · {r.year_level}</dd>
            <dt>Purpose</dt><dd>{r.purpose}</dd>
            <dt>Details</dt><dd>{r.additional_details || '—'}</dd>
            <dt>Submitted</dt><dd>{fmtDateTime(r.created_at)}</dd>
            <dt>Last updated</dt><dd>{fmtDateTime(r.updated_at)}</dd>
          </dl>
        </div>
        <div className="card">
          <h2>Status history</h2>
          <ul className="timeline">
            {r.history.map((h) => (
              <li key={h.id}><StatusBadge status={h.new_status} />
                <small className="block muted">{fmtDateTime(h.created_at)}{h.changed_by_name ? ` · ${h.changed_by_name}` : ''}</small>
                {h.remarks && <p>{h.remarks}</p>}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="card">
        <h2>Supporting files</h2>
        {r.documents.length === 0 ? <p className="muted">No files uploaded.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th>File</th><th>Size</th><th>Uploaded</th>{isAdmin && <th>Auto-classification</th>}</tr></thead>
            <tbody>{r.documents.map((d) => (
              <tr key={d.id}>
                <td><button className="link" onClick={() => downloadDocument(d.id, d.original_name)}>{d.original_name}</button></td>
                <td>{fmtSize(d.file_size)}</td><td>{fmtDate(d.created_at)}</td>
                {isAdmin && <td>{d.predicted_type || '—'} {d.confidence != null && `(${Number(d.confidence).toFixed(0)}%)`}
                  {d.is_confirmed ? <span className="tag ok">Confirmed: {d.confirmed_type}</span> : <span className="tag">Unreviewed</span>}</td>}
              </tr>
            ))}</tbody>
          </table></div>
        )}
        {!isAdmin && r.status === 'Pending' && <label className="upload-more">Add another file<input type="file" accept=".pdf,.docx,.txt,.jpg,.jpeg,.png" onChange={upload} /></label>}
      </div>

      {isAdmin && (
        <div className="card">
          <h2>Admin actions</h2>
          <div className="grid-2">
            <label>Status<select value={status} onChange={(e) => setStatus(e.target.value)}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label>Remarks / rejection reason<input value={remarks} onChange={(e) => setRemarks(e.target.value)} maxLength={1000} /></label>
          </div>
          <div className="actions">
            <button className="btn btn-primary" disabled={busy} onClick={update}>Update status</button>
            {r.status === 'Pending' && <button className="btn btn-success" disabled={busy} onClick={approve}>Approve</button>}
            {r.status !== 'Rejected' && r.status !== 'Completed' && <button className="btn btn-danger" disabled={busy} onClick={reject}>Reject</button>}
          </div>
        </div>
      )}
    </>
  );
}