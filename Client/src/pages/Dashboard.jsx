import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext.jsx';
import { fmtDate } from '../services/format';
import StatusBadge from '../components/StatusBadge.jsx';
import StatusTracker from '../components/StatusTracker.jsx';

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  useEffect(() => { api.get('/requests/stats').then((r) => setStats(r.data.data)); }, []);
  if (!stats) return <p className="muted">Loading…</p>;

  const b = stats.byStatus;
  const cards = [
    ['Total requests', stats.total], ['Pending', b.Pending], ['In progress', b.Approved + b.Processing],
    ['Ready for release', b['Ready for Release']], ['Completed', b.Completed]
  ];
  const latest = stats.recent[0];

  return (
    <>
      <div className="page-head">
        <div><h1>Hello, {user.first_name} 👋</h1><p className="muted">Here is an overview of your document requests.</p></div>
        <Link to="/requests/new" className="btn btn-primary">+ New request</Link>
      </div>
      <div className="cards">{cards.map(([l, n]) => <div className="card stat" key={l}><span>{l}</span><strong>{n}</strong></div>)}</div>
//
      {latest && (
        <div className="card">
          <h2>Latest request: {latest.document_type}</h2>
          <p className="muted">Submitted {fmtDate(latest.created_at)} · <Link to={`/requests/${latest.id}`}>View details</Link></p>
          <StatusTracker status={latest.status} />
        </div>
      )}

      <div className="card">
        <h2>Recent requests</h2>
        {stats.recent.length === 0 ? <p className="muted">You have no requests yet.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th>#</th><th>Document</th><th>Date</th><th>Status</th><th /></tr></thead>
            <tbody>{stats.recent.map((r) => (
              <tr key={r.id}><td>{r.id}</td><td>{r.document_type}</td><td>{fmtDate(r.created_at)}</td>
                <td><StatusBadge status={r.status} /></td><td><Link to={`/requests/${r.id}`}>View</Link></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}