import { useCallback, useEffect, useRef, useState } from 'react';
import api, { errMsg, downloadSharedFile, viewSharedFile, canPreview } from '../../services/api';
import { fmtDate, fmtSize } from '../../services/format';
import Pagination from '../../components/Pagination.jsx';
import Alert from '../../components/Alert.jsx';

const ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.jpg,.jpeg,.png,.zip';
const MAX_MB = 20;
const EMPTY = { id: null, title: '', description: '' };
const label = (s) => `${s.first_name} ${s.last_name}${s.student_id ? ` (${s.student_id})` : ''}`;

export default function Files() {
  const [f, setF] = useState(EMPTY);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [res, setRes] = useState({ data: [], pagination: null });
  const [msg, setMsg] = useState(null);
  const fileInput = useRef(null);

  // recipients
  const [sendAll, setSendAll] = useState(true);
  const [selected, setSelected] = useState({}); // { [studentId]: "Name (ID)" }
  const [pickSearch, setPickSearch] = useState('');
  const [students, setStudents] = useState([]);
  const selectedIds = Object.keys(selected).map(Number);

  const load = useCallback(() => api.get('/files', { params: { search: search || undefined, page, limit: 10 } })
    .then((r) => setRes(r.data)).catch((e) => setMsg({ type: 'error', text: errMsg(e) })), [search, page]);
  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [load]);

  // student picker list
  useEffect(() => {
    if (sendAll) return undefined;
    const t = setTimeout(() => {
      api.get('/students', { params: { search: pickSearch || undefined, limit: 100 } })
        .then((r) => setStudents(r.data.data.filter((s) => s.is_active)))
        .catch((e) => setMsg({ type: 'error', text: errMsg(e) }));
    }, 300);
    return () => clearTimeout(t);
  }, [sendAll, pickSearch]);

  const toggleStudent = (s) => setSelected((p) => {
    const n = { ...p };
    if (n[s.id]) delete n[s.id]; else n[s.id] = label(s);
    return n;
  });
  const selectShown = () => setSelected((p) => { const n = { ...p }; students.forEach((s) => { n[s.id] = label(s); }); return n; });
  const removeSelected = (id) => setSelected((p) => { const n = { ...p }; delete n[id]; return n; });

  const reset = () => {
    setF(EMPTY); setFile(null); setSendAll(true); setSelected({}); setPickSearch('');
    if (fileInput.current) fileInput.current.value = '';
  };

  const save = async (e) => {
    e.preventDefault();
    if (!f.title.trim()) return setMsg({ type: 'error', text: 'Title is required.' });
    if (!f.id && !file) return setMsg({ type: 'error', text: 'Please choose a file to upload.' });
    if (file && file.size > MAX_MB * 1024 * 1024) return setMsg({ type: 'error', text: `File must be ${MAX_MB} MB or smaller.` });
    if (!sendAll && selectedIds.length === 0) return setMsg({ type: 'error', text: 'Select at least one student, or choose "All students".' });

    setBusy(true);
    try {
      if (f.id) {
        await api.put(`/files/${f.id}`, { title: f.title, description: f.description, send_to_all: sendAll, student_ids: selectedIds });
        setMsg({ type: 'success', text: 'File details updated.' });
      } else {
        const data = new FormData();
        data.append('title', f.title);
        data.append('description', f.description);
        data.append('send_to_all', sendAll);
        data.append('student_ids', JSON.stringify(selectedIds));
        data.append('file', file);
        await api.post('/files', data);
        setMsg({ type: 'success', text: sendAll ? 'File uploaded and sent to all students.' : `File uploaded and sent to ${selectedIds.length} student(s).` });
        setPage(1);
      }
      reset(); load();
    } catch (err) { setMsg({ type: 'error', text: errMsg(err) }); } finally { setBusy(false); }
  };

  const startEdit = async (x) => {
    setF({ id: x.id, title: x.title, description: x.description || '' });
    setFile(null); setSendAll(!!x.send_to_all); setSelected({}); setPickSearch('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (!x.send_to_all) {
      try {
        const r = await api.get(`/files/${x.id}/recipients`);
        const m = {};
        r.data.data.forEach((s) => { m[s.id] = label(s); });
        setSelected(m);
      } catch (err) { setMsg({ type: 'error', text: errMsg(err) }); }
    }
  };

  const remove = async (x) => {
    if (!window.confirm(`Delete "${x.title}"? Students will no longer be able to download it.`)) return;
    try { await api.delete(`/files/${x.id}`); setMsg({ type: 'success', text: 'File deleted.' }); load(); }
    catch (err) { setMsg({ type: 'error', text: errMsg(err) }); }
  };
  const run = (fn) => fn().catch((err) => setMsg({ type: 'error', text: errMsg(err) }));

  return (
    <>
      <div className="page-head"><div><h1>Files</h1><p className="muted">Upload documents and choose which students can view and download them.</p></div></div>
      <Alert msg={msg} onClose={() => setMsg(null)} />

      <form className="card" onSubmit={save}>
        <h2>{f.id ? 'Edit file' : 'Upload a file'}</h2>
        <div className="grid-2">
          <label>Title<input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={150} placeholder="e.g. Enrollment Guide 2nd Semester" /></label>
          {!f.id && (
            <label>File<input ref={fileInput} type="file" accept={ACCEPT} onChange={(e) => setFile(e.target.files[0] || null)} /></label>
          )}
        </div>
        <label>Description (optional)<textarea rows="2" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={500} /></label>

        <strong>Send to</strong>
        <label className="check" style={{ padding: '.3rem 0 0' }}>
          <input type="radio" name="audience" checked={sendAll} onChange={() => setSendAll(true)} /> All students
        </label>
        <label className="check" style={{ padding: '.3rem 0 .6rem' }}>
          <input type="radio" name="audience" checked={!sendAll} onChange={() => setSendAll(false)} /> Selected students only
        </label>

        {!sendAll && (
          <div style={{ marginBottom: '1rem' }}>
            <input placeholder="Search student by name, ID or email" value={pickSearch} onChange={(e) => setPickSearch(e.target.value)} />
            <div className="actions">
              <button type="button" className="btn btn-light btn-sm" onClick={selectShown}>Select all shown</button>
              <button type="button" className="btn btn-light btn-sm" onClick={() => setSelected({})}>Clear</button>
              <span className="muted small" style={{ alignSelf: 'center' }}>{selectedIds.length} selected</span>
            </div>
            <div style={{ maxHeight: 220, overflowY: 'auto', border: '1px solid var(--line)', borderRadius: 10, padding: '.4rem .8rem', marginTop: '.6rem' }}>
              {students.length === 0 ? <p className="muted small">No students found.</p> : students.map((s) => (
                <label key={s.id} className="check" style={{ padding: '.25rem 0' }}>
                  <input type="checkbox" checked={!!selected[s.id]} onChange={() => toggleStudent(s)} />
                  {label(s)} <small className="muted">{s.course}</small>
                </label>
              ))}
            </div>
            {selectedIds.length > 0 && (
              <div className="row-actions" style={{ marginTop: '.6rem' }}>
                {selectedIds.map((id) => (
                  <button type="button" key={id} className="btn btn-light btn-sm" title="Remove" onClick={() => removeSelected(id)}>{selected[id]} ×</button>
                ))}
              </div>
            )}
          </div>
        )}

        {!f.id && <p className="muted small">Allowed: PDF, Word, Excel, PowerPoint, TXT, CSV, JPG, PNG, ZIP · up to {MAX_MB} MB.</p>}
        <div className="actions">
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : f.id ? 'Save changes' : 'Upload file'}</button>
          {f.id && <button type="button" className="btn btn-light" onClick={reset}>Cancel</button>}
        </div>
      </form>

      <div className="card filters"><input placeholder="Search files" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} /></div>
      <div className="card">
        {res.data.length === 0 ? <p className="muted">No files uploaded yet.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Title</th><th>File</th><th>Sent to</th><th>Size</th><th>Uploaded</th><th>Actions</th></tr></thead>
            <tbody>{res.data.map((x) => (
              <tr key={x.id}>
                <td><strong>{x.title}</strong>{x.description && <small className="block muted">{x.description}</small>}</td>
                <td>{x.original_name}</td>
                <td>{x.send_to_all ? 'All students' : `${x.recipient_count} student${x.recipient_count === 1 ? '' : 's'}`}</td>
                <td>{fmtSize(x.file_size)}</td>
                <td>{fmtDate(x.created_at)}<small className="block muted">{x.uploaded_by_name}</small></td>
                <td className="row-actions">
                  {canPreview(x.mime_type) && <button className="btn btn-light btn-sm" onClick={() => run(() => viewSharedFile(x.id))}>View</button>}
                  <button className="btn btn-light btn-sm" onClick={() => run(() => downloadSharedFile(x.id, x.original_name))}>Download</button>
                  <button className="btn btn-light btn-sm" onClick={() => startEdit(x)}>Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => remove(x)}>Delete</button>
                </td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        <Pagination pagination={res.pagination} onChange={setPage} />
      </div>
    </>
  );
}