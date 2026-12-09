import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { downloadDocument, errMsg } from '../../services/api';
import Pagination from '../../components/Pagination.jsx';
import Alert from '../../components/Alert.jsx';

export default function Classification() {
  const [tab, setTab] = useState('false');
  const [page, setPage] = useState(1);
  const [res, setRes] = useState({ data: [], summary: null, pagination: null });
  const [types, setTypes] = useState([]);
  const [choice, setChoice] = useState({});
  const [msg, setMsg] = useState(null);

  const load = useCallback(() => {
    const params = { page, limit: 10 };
    if (tab !== 'all') params.confirmed = tab;
    api.get('/classifications', { params }).then((r) => setRes(r.data)).catch((e) => setMsg({ type: 'error', text: errMsg(e) }));
  }, [tab, page]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { api.get('/document-types', { params: { all: true } }).then((r) => setTypes(r.data.data)); }, []);

  const typeId = (d) => choice[d.id] || types.find((t) => t.name === d.predicted_type)?.id || '';
  const confirm = async (d) => {
    try {
      await api.patch(`/classifications/${d.id}`, { document_type_id: Number(typeId(d)) || undefined });
      setMsg({ type: 'success', text: 'Classification saved.' }); load();
    } catch (e) { setMsg({ type: 'error', text: errMsg(e) }); }
  };
  const rerun = async (d) => {
    try { await api.post(`/classifications/${d.id}/reclassify`); setMsg({ type: 'success', text: 'Document re-classified.' }); load(); }
    catch (e) { setMsg({ type: 'error', text: errMsg(e) }); }
  };

  const s = res.summary;
  const accuracy = s && Number(s.confirmed) > 0 ? Math.round((Number(s.correct_predictions) / Number(s.confirmed)) * 100) : null;

  return (
    <>
      <div className="page-head"><div><h1>Document Classification</h1><p className="muted">Review the category the system predicted for each uploaded file.</p></div></div>
      <Alert msg={msg} onClose={() => setMsg(null)} />
      {s && <div className="cards">
        <div className="card stat"><span>Files analysed</span><strong>{s.total_documents}</strong></div>
        <div className="card stat"><span>Confirmed by admin</span><strong>{Number(s.confirmed) || 0}</strong></div>
        <div className="card stat"><span>Prediction accuracy</span><strong>{accuracy === null ? '—' : `${accuracy}%`}</strong></div>
      </div>}
      <div className="tabs">
        {[['false', 'Needs review'], ['true', 'Confirmed'], ['all', 'All']].map(([k, l]) => (
          <button key={k} className={tab === k ? 'active' : ''} onClick={() => { setTab(k); setPage(1); }}>{l}</button>
        ))}
      </div>
      <div className="card">
        {res.data.length === 0 ? <p className="muted">No documents in this view.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th>File</th><th>Student / Request</th><th>Predicted</th><th>Confidence</th><th>Final category</th><th>Actions</th></tr></thead>
            <tbody>{res.data.map((d) => (
              <tr key={d.id}>
                <td><button className="link" onClick={() => downloadDocument(d.id, d.original_name)}>{d.original_name}</button>
                  {d.text_preview && <small className="block muted clip">{d.text_preview}</small>}</td>
                <td>{d.student_name}<small className="block"><Link to={`/admin/requests/${d.request_id}`}>Request #{d.request_id}</Link> · {d.requested_type}</small></td>
                <td>{d.predicted_type || '—'}<small className="block muted">{d.classification_method === 'ai' ? 'AI' : 'Keyword'}</small></td>
                <td><div className="meter"><span style={{ width: `${Number(d.confidence) || 0}%` }} /></div><small>{Number(d.confidence || 0).toFixed(0)}%</small></td>
                <td>{d.is_confirmed ? <span className="tag ok">{d.confirmed_type}</span> : <span className="tag">Unreviewed</span>}</td>
                <td className="row-actions">
                  <select value={typeId(d)} onChange={(e) => setChoice({ ...choice, [d.id]: e.target.value })}>
                    <option value="">Select…</option>{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                  <button className="btn btn-success btn-sm" onClick={() => confirm(d)}>
                    {Number(typeId(d)) && types.find((t) => t.id === Number(typeId(d)))?.name !== d.predicted_type ? 'Correct' : 'Confirm'}
                  </button>
                  <button className="btn btn-light btn-sm" onClick={() => rerun(d)}>Re-run</button>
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