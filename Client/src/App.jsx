import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AppLayout from './layouts/AppLayout.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Dashboard from './pages/Dashboard.jsx';
import SubmitRequest from './pages/SubmitRequest.jsx';
import RequestList from './pages/RequestList.jsx';
import RequestDetails from './pages/RequestDetails.jsx';
import Notifications from './pages/Notifications.jsx';
import Profile from './pages/Profile.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import DocumentTypes from './pages/admin/DocumentTypes.jsx';
import Classification from './pages/admin/Classification.jsx';
import Students from './pages/admin/Students.jsx';
import Files from './pages/Files.jsx';
import AdminFiles from './pages/admin/Files.jsx';

function Home() {
  const { user, loading } = useAuth();
  if (loading) return <div className="center-screen">Loading…</div>;
  return <Navigate to={!user ? '/login' : user.role === 'admin' ? '/admin' : '/dashboard'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login portal="student" />} />
      <Route path="/register" element={<Register />} />
      <Route path="/admin/login" element={<Login portal="admin" />} />

      <Route element={<ProtectedRoute role="student" />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/requests/new" element={<SubmitRequest />} />
          <Route path="/requests" element={<RequestList openOnly />} />
          <Route path="/requests/:id" element={<RequestDetails />} />
          <Route path="/history" element={<RequestList />} />
          <Route path="/files" element={<Files />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/profile" element={<Profile />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute role="admin" />}>
        <Route element={<AppLayout />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/requests" element={<RequestList openOnly />} />
          <Route path="/admin/requests/:id" element={<RequestDetails />} />
          <Route path="/admin/history" element={<RequestList />} />
          <Route path="/admin/document-types" element={<DocumentTypes />} />
          <Route path="/admin/classification" element={<Classification />} />
          <Route path="/admin/students" element={<Students />} />
          <Route path="/admin/files" element={<AdminFiles />} />
        </Route>
      </Route>

      <Route path="*" element={<Home />} />
    </Routes>
  );
}