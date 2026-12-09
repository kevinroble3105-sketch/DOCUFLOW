import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../../services/api';
import { fmtDate } from '../../services/format';
import Pagination from '../../components/Pagination.jsx';
import Alert from '../../components/Alert.jsx';

export default function Students() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [res, setRes] = useState({ data: [], pagination: null });
  const [msg, setMsg] = useState(null);

  const load = useCallback(() => api.get('/students', { params: { search: search || undefined, page, limit: 10 } })
    .then((r) => setRes(r.data)).catch((e) => setMsg({ type: 'error', text: errMsg(e) })), [search, page]);
  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [load]);

  const toggle = async (s) => {
    try { await api.patch(`/students/${s.id}/toggle`); load(); } catch (e) { setMsg({ type: 'error', text: errMsg(e) }); }
  };

  return (
    <>
      <div className="page-head"><div><h1>Student Management</h1><p className="muted">Registered student accounts.</p></div></div>
      <Alert msg={msg} onClose={() => setMsg(null)} />
      <div className="card filters"><input placeholder="Search name, ID or email" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} /></div>
      <div className="card">
        {res.data.length === 0 ? <p className="muted">No students found.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Student</th><th>Course</th><th>Email</th><th>Requests</th><th>Joined</th><th>Status</th><th /></tr></thead>
            <tbody>{res.data.map((s) => (
              <tr key={s.id}><td>{s.first_name} {s.last_name}<small className="block muted">{s.student_id}</small></td>
                <td>{s.course}<small className="block muted">{s.year_level}</small></td><td>{s.email}</td><td>{s.request_count}</td><td>{fmtDate(s.created_at)}</td>
                <td><span className={`badge ${s.is_active ? 'badge-completed' : 'badge-rejected'}`}>{s.is_active ? 'Active' : 'Deactivated'}</span></td>
                <td><button className={`btn btn-sm ${s.is_active ? 'btn-danger' : 'btn-success'}`} onClick={() => toggle(s)}>{s.is_active ? 'Deactivate' : 'Activate'}</button></td></tr>
            ))}</tbody>
          </table></div>
        )}
        <Pagination pagination={res.pagination} onChange={setPage} />
      </div>
    </>
  );
}