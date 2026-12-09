import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext.jsx';
import { fmtDate, STATUSES, OPEN_STATUSES } from '../services/format';
import StatusBadge from '../components/StatusBadge.jsx';
import Pagination from '../components/Pagination.jsx';
import Alert from '../components/Alert.jsx';

/**
 * Shared list page.
 *  student: openOnly = "My Requests", otherwise "Request History"
 *  admin:   openOnly = "Manage Requests", otherwise "Request History"
 */
export default function RequestList({ openOnly = false }) {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const base = isAdmin ? '/admin' : '';
  const [types, setTypes] = useState([]);
  const [f, setF] = useState({ search: '', status: '', document_type_id: '', from: '', to: '', page: 1 });
  const [data, setData] = useState({ rows: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState(null);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v, page: k === 'page' ? v : 1 }));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = Object.fromEntries(Object.entries(f).filter(([, v]) => v));
      if (openOnly && !params.status) params.status = OPEN_STATUSES.join(',');
      params.limit = 10;
      const res = await api.get(isAdmin ? '/requests' : '/requests/mine', { params });
      setData({ rows: res.data.data, pagination: res.data.pagination });
    } catch (e) { setMsg({ type: 'error', text: errMsg(e) }); } finally { setLoading(false); }
  }, [f, openOnly, isAdmin]);

  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [load]);
  useEffect(() => { api.get('/document-types', { params: { all: true } }).then((r) => setTypes(r.data.data)); }, []);

  const approve = async (id) => {
    try { await api.post(`/requests/${id}/approve`, {}); setMsg({ type: 'success', text: `Request #${id} approved.` }); load(); }
    catch (e) { setMsg({ type: 'error', text: errMsg(e) }); }
  };
  const reject = async (id) => {
    const remarks = window.prompt('Reason for rejection (required):');
    if (!remarks || !remarks.trim()) return;
    try { await api.post(`/requests/${id}/reject`, { remarks }); setMsg({ type: 'success', text: `Request #${id} rejected.` }); load(); }
    catch (e) { setMsg({ type: 'error', text: errMsg(e) }); }
  };

  const title = openOnly ? (isAdmin ? 'Manage Requests' : 'My Requests') : 'Request History';
  const sub = openOnly ? 'Requests that are still in progress.' : 'Every request ever submitted, including completed and rejected ones.';

  return (
    <>
      <div className="page-head"><div><h1>{title}</h1><p className="muted">{sub}</p></div>
        {!isAdmin && <Link to="/requests/new" className="btn btn-primary">+ New request</Link>}</div>
      <Alert msg={msg} onClose={() => setMsg(null)} />
      <div className="card filters">
        {isAdmin && <input placeholder="Search student name or ID" value={f.search} onChange={(e) => set('search', e.target.value)} />}
        <select value={f.status} onChange={(e) => set('status', e.target.value)}>
          <option value="">{openOnly ? 'All open statuses' : 'All statuses'}</option>
          {(openOnly ? OPEN_STATUSES : STATUSES).map((s) => <option key={s}>{s}</option>)}
        </select>
        <select value={f.document_type_id} onChange={(e) => set('document_type_id', e.target.value)}>
          <option value="">All documents</option>
          {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <input type="date" value={f.from} onChange={(e) => set('from', e.target.value)} aria-label="From date" />
        <input type="date" value={f.to} onChange={(e) => set('to', e.target.value)} aria-label="To date" />
      </div>
      <div className="card">
        {loading ? <p className="muted">Loading…</p> : data.rows.length === 0 ? <p className="muted">No requests found.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th>#</th>{isAdmin && <th>Student</th>}<th>Document</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{data.rows.map((r) => (
              <tr key={r.id}>
                <td>{r.id}</td>
                {isAdmin && <td>{r.first_name} {r.last_name}<small className="block muted">{r.student_id_number}</small></td>}
                <td>{r.document_type}{r.file_count > 0 && <small className="block muted">📎 {r.file_count} file</small>}</td>
                <td>{fmtDate(r.created_at)}</td>
                <td><StatusBadge status={r.status} /></td>
                <td className="row-actions">
                  <Link className="btn btn-light btn-sm" to={`${base}/requests/${r.id}`}>View</Link>
                  {isAdmin && openOnly && r.status === 'Pending' && (<>
                    <button className="btn btn-success btn-sm" onClick={() => approve(r.id)}>Approve</button>
                    <button className="btn btn-danger btn-sm" onClick={() => reject(r.id)}>Reject</button>
                  </>)}
                </td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        <Pagination pagination={data.pagination} onChange={(p) => set('page', p)} />
      </div>
    </>
  );
}