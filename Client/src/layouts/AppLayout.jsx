import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../services/api';

const NAV = {
  student: [
    ['/dashboard', 'Dashboard', '🏠'],
    ['/requests/new', 'New Request', '➕'],
    ['/requests', 'My Requests', '📄'],
    ['/history', 'Request History', '🕘'],
    ['/files', 'Files', '📁'],
    ['/notifications', 'Notifications', '🔔'],
    ['/profile', 'Profile Settings', '👤']
  ],
  admin: [
    ['/admin', 'Dashboard', '🏠'],
    ['/admin/requests', 'Manage Requests', '📄'],
    ['/admin/history', 'Request History', '🕘'],
    ['/admin/document-types', 'Document Types', '🗂️'],
    ['/admin/classification', 'Classification', '🤖'],
    ['/admin/files', 'Files', '📁'],
    ['/admin/students', 'Students', '🎓']
  ]
};

export default function AppLayout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const isAdmin = user.role === 'admin';

  useEffect(() => { setOpen(false); }, [loc.pathname]);

  useEffect(() => {
    if (isAdmin) return undefined;
    const load = () => api.get('/notifications', { params: { unread: true } }).then((r) => setUnread(r.data.unread)).catch(() => {});
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [isAdmin, loc.pathname]);

  const signOut = () => { logout(); nav(isAdmin ? '/admin/login' : '/login'); };

  return (
    <div className="app">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand">📑 DocuFlow</div>
        <nav>
          {NAV[user.role].map(([to, label, icon]) => (
            <NavLink key={to} to={to} end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <span>{icon}</span> {label}
              {label === 'Notifications' && unread > 0 && <span className="count">{unread}</span>}
            </NavLink>
          ))}
        </nav>
      </aside>
      {open && <div className="backdrop" onClick={() => setOpen(false)} />}
      <div className="main">
        <header className="topbar">
          <button className="menu-btn" onClick={() => setOpen(true)} aria-label="Open menu">☰</button>
          <div className="spacer" />
          {!isAdmin && (
            <Link to="/notifications" className="bell" aria-label="Notifications">🔔{unread > 0 && <span className="count">{unread}</span>}</Link>
          )}
          <div className="who">
            <strong>{user.first_name} {user.last_name}</strong>
            <small>{isAdmin ? 'Administrator' : user.student_id}</small>
          </div>
          <button className="btn btn-light btn-sm" onClick={signOut}>Log out</button>
        </header>
        <main className="content"><Outlet /></main>
      </div>
    </div>
  );
}