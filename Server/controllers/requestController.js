const fs = require('fs');
const pool = require('../config/db');
const asyncHandler = require('../middleware/asyncHandler');
const ApiError = require('../utils/ApiError');
const { analyzeFile, saveUpload } = require('../services/documentService');

const STATUSES = ['Pending', 'Approved', 'Processing', 'Ready for Release', 'Completed', 'Rejected'];
const STATUS_MESSAGES = {
  Approved: 'has been approved.',
  Processing: 'is now being processed.',
  'Ready for Release': 'is ready for release. Please claim it at the registrar.',
  Completed: 'has been completed.',
  Rejected: 'was rejected.',
  Pending: 'is pending review.'
};
const discard = (file) => file && fs.unlink(file.path, () => {});

const BASE_SELECT = `
  SELECT r.*, dt.name AS document_type, u.first_name, u.last_name, u.email,
         (SELECT COUNT(*) FROM uploaded_documents d WHERE d.request_id = r.id) AS file_count
  FROM document_requests r
  JOIN document_types dt ON dt.id = r.document_type_id
  JOIN users u ON u.id = r.user_id`;

/** Shared list builder: students are always scoped to their own requests. */
async function listRequests(req, res, forceOwn) {
  const own = forceOwn || req.user.role === 'student';
  const { search, status, document_type_id, from, to } = req.query;
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 10));
  const where = [];
  const params = [];

  if (own) { where.push('r.user_id = ?'); params.push(req.user.id); }
  if (search) {
    where.push(`(CONCAT(u.first_name,' ',u.last_name) LIKE ? OR r.student_id_number LIKE ?)`);
    params.push(`%${search}%`, `%${search}%`);
  }
  // Accepts one status or a comma-separated list
  const statuses = String(status || '').split(',').filter((s) => STATUSES.includes(s));
  if (statuses.length) { where.push(`r.status IN (${statuses.map(() => '?').join(',')})`); params.push(...statuses); }
  if (document_type_id) { where.push('r.document_type_id = ?'); params.push(document_type_id); }
  if (from) { where.push('DATE(r.created_at) >= ?'); params.push(from); }
  if (to) { where.push('DATE(r.created_at) <= ?'); params.push(to); }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM document_requests r JOIN users u ON u.id = r.user_id ${clause}`, params);
  const [rows] = await pool.query(`${BASE_SELECT} ${clause} ORDER BY r.created_at DESC LIMIT ? OFFSET ?`,
    [...params, limit, (page - 1) * limit]);
  res.json({ success: true, data: rows, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}

exports.listAll = asyncHandler((req, res) => listRequests(req, res, false));
exports.listMine = asyncHandler((req, res) => listRequests(req, res, true));

exports.stats = asyncHandler(async (req, res) => {
  const own = req.user.role === 'student';
  const [rows] = await pool.query(
    `SELECT status, COUNT(*) AS count FROM document_requests ${own ? 'WHERE user_id = ?' : ''} GROUP BY status`,
    own ? [req.user.id] : []);
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  rows.forEach((r) => { byStatus[r.status] = r.count; });
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  const [recent] = await pool.query(`${BASE_SELECT} ${own ? 'WHERE r.user_id = ?' : ''} ORDER BY r.created_at DESC LIMIT 5`,
    own ? [req.user.id] : []);
  res.json({ success: true, data: { total, byStatus, recent } });
});

exports.getOne = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(`${BASE_SELECT} WHERE r.id = ?`, [req.params.id]);
  const request = rows[0];
  // Same 404 for "missing" and "not yours" so students can't probe other IDs.
  if (!request || (req.user.role === 'student' && request.user_id !== req.user.id)) throw new ApiError(404, 'Request not found.');

  const [history] = await pool.query(
    `SELECT h.*, CONCAT(u.first_name,' ',u.last_name) AS changed_by_name
     FROM request_history h LEFT JOIN users u ON u.id = h.changed_by WHERE h.request_id = ? ORDER BY h.created_at, h.id`, [req.params.id]);
  const [documents] = await pool.query(
    `SELECT d.id, d.original_name, d.mime_type, d.file_size, d.confidence, d.classification_method, d.is_confirmed, d.created_at,
            pt.name AS predicted_type, ct.name AS confirmed_type
     FROM uploaded_documents d
     LEFT JOIN document_types pt ON pt.id = d.predicted_type_id
     LEFT JOIN document_types ct ON ct.id = d.confirmed_type_id
     WHERE d.request_id = ?`, [req.params.id]);
  if (req.user.role === 'student') documents.forEach((d) => { delete d.predicted_type; delete d.confidence; });
  res.json({ success: true, data: { ...request, history, documents } });
});

exports.create = asyncHandler(async (req, res) => {
  const { document_type_id, student_id_number, course, year_level, purpose, additional_details } = req.body;
  let conn;
  try {
    const [types] = await pool.query('SELECT * FROM document_types WHERE id = ? AND is_active = 1', [document_type_id]);
    if (!types.length) throw new ApiError(400, 'Selected document type is not available.');
    if (types[0].requires_upload && !req.file) throw new ApiError(400, `${types[0].name} requires a supporting file upload.`);
    const analysis = req.file ? await analyzeFile(req.file) : null;

    conn = await pool.getConnection();
    await conn.beginTransaction();
    const [r] = await conn.query(
      `INSERT INTO document_requests (user_id, document_type_id, student_id_number, course, year_level, purpose, additional_details)
       VALUES (?,?,?,?,?,?,?)`,
      [req.user.id, document_type_id, student_id_number, course, year_level, purpose, additional_details || null]);
    await conn.query('INSERT INTO request_history (request_id, changed_by, old_status, new_status, remarks) VALUES (?,?,NULL,?,?)',
      [r.insertId, req.user.id, 'Pending', 'Request submitted.']);
    await conn.query('INSERT INTO notifications (user_id, request_id, title, message) VALUES (?,?,?,?)',
      [req.user.id, r.insertId, `Request #${r.insertId} submitted`, `Your request for ${types[0].name} was submitted and is pending review.`]);
    if (req.file) await saveUpload(conn, r.insertId, req.file, analysis);
    await conn.commit();
    res.status(201).json({ success: true, message: 'Request submitted successfully.', data: { id: r.insertId } });
  } catch (e) {
    if (conn) await conn.rollback();
    discard(req.file);
    throw e;
  } finally {
    if (conn) conn.release();
  }
});

exports.addDocument = asyncHandler(async (req, res) => {
  try {
    if (!req.file) throw new ApiError(400, 'A file is required.');
    const [rows] = await pool.query('SELECT user_id, status FROM document_requests WHERE id = ?', [req.params.id]);
    if (!rows.length || rows[0].user_id !== req.user.id) throw new ApiError(404, 'Request not found.');
    if (rows[0].status !== 'Pending') throw new ApiError(400, 'Files can only be added while the request is pending.');
    const analysis = await analyzeFile(req.file);
    const id = await saveUpload(pool, req.params.id, req.file, analysis);
    res.status(201).json({ success: true, message: 'File uploaded.', data: { id } });
  } catch (e) { discard(req.file); throw e; }
});

async function applyStatus(requestId, adminId, status, remarks) {
  if (!STATUSES.includes(status)) throw new ApiError(400, 'Invalid status.');
  if (status === 'Rejected' && !remarks?.trim()) throw new ApiError(400, 'A rejection reason is required.');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query(
      `SELECT r.*, dt.name AS document_type FROM document_requests r JOIN document_types dt ON dt.id = r.document_type_id
       WHERE r.id = ? FOR UPDATE`, [requestId]);
    if (!rows.length) throw new ApiError(404, 'Request not found.');
    const reqRow = rows[0];
    if (reqRow.status === status && !remarks) throw new ApiError(400, `Request is already ${status}.`);

    await conn.query('UPDATE document_requests SET status = ?, admin_remarks = COALESCE(?, admin_remarks) WHERE id = ?',
      [status, remarks?.trim() || null, requestId]);
    await conn.query('INSERT INTO request_history (request_id, changed_by, old_status, new_status, remarks) VALUES (?,?,?,?,?)',
      [requestId, adminId, reqRow.status, status, remarks?.trim() || null]);
    await conn.query('INSERT INTO notifications (user_id, request_id, title, message) VALUES (?,?,?,?)',
      [reqRow.user_id, requestId, `Request #${requestId}: ${status}`,
       `Your request for ${reqRow.document_type} ${STATUS_MESSAGES[status]}${remarks ? ` Remarks: ${remarks.trim()}` : ''}`.slice(0, 500)]);
    await conn.commit();
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
}

exports.updateStatus = asyncHandler(async (req, res) => {
  await applyStatus(req.params.id, req.user.id, req.body.status, req.body.remarks);
  res.json({ success: true, message: `Status updated to ${req.body.status}.` });
});
exports.approve = asyncHandler(async (req, res) => {
  await applyStatus(req.params.id, req.user.id, 'Approved', req.body.remarks);
  res.json({ success: true, message: 'Request approved.' });
});
exports.reject = asyncHandler(async (req, res) => {
  await applyStatus(req.params.id, req.user.id, 'Rejected', req.body.remarks);
  res.json({ success: true, message: 'Request rejected.' });
});

exports.STATUSES = STATUSES;