import { useEffect, useState } from 'react';
import api, { errMsg } from '../../services/api';
import Alert from '../../components/Alert.jsx';

const EMPTY = { id: null, name: '', description: '', requires_upload: false };

export default function DocumentTypes() {
  const [types, setTypes] = useState([]);
  const [f, setF] = useState(EMPTY);
  const [msg, setMsg] = useState(null);
  const load = () => api.get('/document-types', { params: { all: true } }).then((r) => setTypes(r.data.data));
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    if (!f.name.trim() || !f.description.trim()) return setMsg({ type: 'error', text: 'Name and description are required.' });
    try {
      const body = { name: f.name, description: f.description, requires_upload: f.requires_upload };
      if (f.id) await api.put(`/document-types/${f.id}`, body); else await api.post('/document-types', body);
      setMsg({ type: 'success', text: f.id ? 'Document type updated.' : 'Document type added.' });
      setF(EMPTY); load();
    } catch (err) { setMsg({ type: 'error', text: errMsg(err) }); }
  };
  const toggle = async (t) => {
    try { await api.patch(`/document-types/${t.id}/toggle`); load(); } catch (err) { setMsg({ type: 'error', text: errMsg(err) }); }
  };

  return (
    <>
      <div className="page-head"><div><h1>Document Types</h1><p className="muted">Manage the documents students can request.</p></div></div>
      <Alert msg={msg} onClose={() => setMsg(null)} />
      <form className="card" onSubmit={save}>
        <h2>{f.id ? 'Edit document type' : 'Add document type'}</h2>
        <div className="grid-2">
          <label>Name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={100} /></label>
          <label className="check"><input type="checkbox" checked={!!f.requires_upload} onChange={(e) => setF({ ...f, requires_upload: e.target.checked })} /> Requires supporting file</label>
        </div>
        <label>Description<textarea rows="2" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={500} /></label>
        <div className="actions">
          <button className="btn btn-primary">{f.id ? 'Save changes' : 'Add type'}</button>
          {f.id && <button type="button" className="btn btn-light" onClick={() => setF(EMPTY)}>Cancel</button>}
        </div>
      </form>
      <div className="card"><div className="table-wrap"><table>
        <thead><tr><th>Name</th><th>Description</th><th>File</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>{types.map((t) => (
          <tr key={t.id}><td><strong>{t.name}</strong></td><td>{t.description}</td><td>{t.requires_upload ? 'Required' : 'Optional'}</td>
            <td><span className={`badge ${t.is_active ? 'badge-completed' : 'badge-rejected'}`}>{t.is_active ? 'Active' : 'Inactive'}</span></td>
            <td className="row-actions">
              <button className="btn btn-light btn-sm" onClick={() => { setF({ id: t.id, name: t.name, description: t.description, requires_upload: !!t.requires_upload }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
              <button className={`btn btn-sm ${t.is_active ? 'btn-danger' : 'btn-success'}`} onClick={() => toggle(t)}>{t.is_active ? 'Deactivate' : 'Activate'}</button>
            </td></tr>
        ))}</tbody>
      </table></div></div>
    </>
  );
}