import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { fmtDate } from '../../services/format';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [toReview, setToReview] = useState(0);

  useEffect(() => {
    api.get('/requests/stats').then((r) => setStats(r.data.data));
    api.get('/classifications', { params: { confirmed: false, limit: 1 } }).then((r) => setToReview(r.data.pagination.total));
  }, []);
  if (!stats) return <p className="muted">Loading…</p>;
  const b = stats.byStatus;
  const cards = [
    ['Total requests', stats.total], ['Pending', b.Pending], ['Approved', b.Approved], ['Processing', b.Processing],
    ['Ready for release', b['Ready for Release']], ['Completed', b.Completed], ['Rejected', b.Rejected]
  ];

  return (
    <>
      <div className="page-head"><div><h1>Admin Dashboard</h1><p className="muted">Overview of all student document requests.</p></div>
        <div className="actions"><Link to="/admin/files" className="btn btn-light">Upload files</Link>
  <Link to="/admin/requests" className="btn btn-primary">Manage requests</Link></div></div>
      <div className="cards">{cards.map(([l, n]) => <div className="card stat" key={l}><span>{l}</span><strong>{n}</strong></div>)}
        <Link to="/admin/classification" className="card stat link-card"><span>Files awaiting classification review</span><strong>{toReview}</strong></Link></div>
      <div className="card">
        <h2>Latest requests</h2>
        {stats.recent.length === 0 ? <p className="muted">No requests yet.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th>#</th><th>Student</th><th>Document</th><th>Date</th><th>Status</th><th /></tr></thead>
            <tbody>{stats.recent.map((r) => (
              <tr key={r.id}><td>{r.id}</td><td>{r.first_name} {r.last_name}<small className="block muted">{r.student_id_number}</small></td>
                <td>{r.document_type}</td><td>{fmtDate(r.created_at)}</td><td><StatusBadge status={r.status} /></td>
                <td><Link to={`/admin/requests/${r.id}`}>View</Link></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}