import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { fmtDateTime } from '../services/format';

export default function Notifications() {
  const nav = useNavigate();
  const [items, setItems] = useState(null);
  const load = () => api.get('/notifications').then((r) => setItems(r.data.data));
  useEffect(() => { load(); }, []);

  const open = async (n) => {
    if (!n.is_read) await api.patch(`/notifications/${n.id}/read`);
    if (n.request_id) nav(`/requests/${n.request_id}`); else load();
  };
  const readAll = async () => { await api.patch('/notifications/read-all'); load(); };

  return (
    <>
      <div className="page-head"><div><h1>Notifications</h1><p className="muted">Updates about your requests.</p></div>
        <button className="btn btn-light" onClick={readAll}>Mark all as read</button></div>
      <div className="card">
        {!items ? <p className="muted">Loading…</p> : items.length === 0 ? <p className="muted">No notifications yet.</p> : (
          <ul className="notif-list">{items.map((n) => (
            <li key={n.id} className={n.is_read ? '' : 'unread'} onClick={() => open(n)}>
              <strong>{n.title}</strong><p>{n.message}</p><small className="muted">{fmtDateTime(n.created_at)}</small>
            </li>
          ))}</ul>
        )}
      </div>
    </>
  );
}