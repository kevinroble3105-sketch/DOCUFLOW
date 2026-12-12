import { useCallback, useEffect, useState } from 'react';
import api, { errMsg, downloadSharedFile, viewSharedFile, canPreview } from '../services/api';
import { fmtDate, fmtSize } from '../services/format';
import Pagination from '../components/Pagination.jsx';
import Alert from '../components/Alert.jsx';

export default function Files() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [res, setRes] = useState({ data: [], pagination: null });
  const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState(null);

  const load = useCallback(() => api.get('/files', { params: { search: search || undefined, page, limit: 10 } })
    .then((r) => setRes(r.data)).catch((e) => setMsg({ type: 'error', text: errMsg(e) })).finally(() => setLoaded(true)), [search, page]);
  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [load]);

  const run = (fn) => fn().catch((err) => setMsg({ type: 'error', text: errMsg(err) }));

  return (
    <>
      <div className="page-head"><div><h1>Files</h1><p className="muted">Forms, guides and other documents shared by the school administration.</p></div></div>
      <Alert msg={msg} onClose={() => setMsg(null)} />
      <div className="card filters"><input placeholder="Search files" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} /></div>
      <div className="card">
        {!loaded ? <p className="muted">Loading…</p> : res.data.length === 0 ? <p className="muted">No files available yet.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Title</th><th>File</th><th>Size</th><th>Date</th><th /></tr></thead>
            <tbody>{res.data.map((x) => (
              <tr key={x.id}>
                <td><strong>{x.title}</strong>{x.description && <small className="block muted">{x.description}</small>}</td>
                <td>{x.original_name}</td><td>{fmtSize(x.file_size)}</td><td>{fmtDate(x.created_at)}</td>
                <td className="row-actions">
                  {canPreview(x.mime_type) && <button className="btn btn-light btn-sm" onClick={() => run(() => viewSharedFile(x.id))}>View</button>}
                  <button className="btn btn-primary btn-sm" onClick={() => run(() => downloadSharedFile(x.id, x.original_name))}>Download</button>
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