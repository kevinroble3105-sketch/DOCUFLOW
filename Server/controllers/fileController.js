const fs = require('fs');
const path = require('path');
const pool = require('../config/db');
const asyncHandler = require('../middleware/asyncHandler');
const ApiError = require('../utils/ApiError');
const { dir } = require('../middleware/uploadShared');

// Types that are safe to render in the browser tab. Everything else is download-only.
const INLINE_OK = new Set(['application/pdf', 'image/jpeg', 'image/png', 'text/plain']);

const COLUMNS = `f.id, f.title, f.description, f.send_to_all, f.original_name, f.mime_type, f.file_size, f.created_at,
                 CONCAT(u.first_name, ' ', u.last_name) AS uploaded_by_name,
                 (SELECT COUNT(*) FROM shared_file_recipients x WHERE x.file_id = f.id) AS recipient_count`;
const storedPath = (name) => path.join(dir, path.basename(name));
const removeFile = (name) => fs.unlink(storedPath(name), () => {});

/** Reads send_to_all + student_ids from JSON or multipart bodies. */
function parseRecipients(body) {
  const raw = body.send_to_all;
  const sendAll = raw === undefined || raw === true || raw === 'true' || raw === '1' || raw === 1;
  let ids = body.student_ids;
  if (typeof ids === 'string') { try { ids = JSON.parse(ids); } catch { ids = []; } }
  ids = [...new Set((Array.isArray(ids) ? ids : []).map(Number).filter((n) => Number.isInteger(n) && n > 0))];
  return { sendAll, ids: sendAll ? [] : ids };
}

async function checkStudents(conn, ids) {
  if (!ids.length) throw new ApiError(400, 'Please select at least one student.');
  const [rows] = await conn.query("SELECT id FROM users WHERE role = 'student' AND id IN (?)", [ids]);
  if (rows.length !== ids.length) throw new ApiError(400, 'One or more selected students are invalid.');
}

async function saveRecipients(conn, fileId, ids) {
  await conn.query('DELETE FROM shared_file_recipients WHERE file_id = ?', [fileId]);
  if (ids.length) await conn.query('INSERT INTO shared_file_recipients (file_id, user_id) VALUES ?', [ids.map((id) => [fileId, id])]);
}

/** Students: only files sent to everyone or to them. Admins: everything. */
exports.list = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 10));
  const conds = [];
  const params = [];
  if (req.user.role === 'student') {
    conds.push('(f.send_to_all = 1 OR EXISTS (SELECT 1 FROM shared_file_recipients r WHERE r.file_id = f.id AND r.user_id = ?))');
    params.push(req.user.id);
  }
  if (req.query.search) {
    conds.push('(f.title LIKE ? OR f.description LIKE ? OR f.original_name LIKE ?)');
    params.push(...Array(3).fill(`%${req.query.search}%`));
  }
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM shared_files f ${where}`, params);
  const [rows] = await pool.query(
    `SELECT ${COLUMNS} FROM shared_files f LEFT JOIN users u ON u.id = f.uploaded_by
     ${where} ORDER BY f.created_at DESC, f.id DESC LIMIT ? OFFSET ?`, [...params, limit, (page - 1) * limit]);
  res.json({ success: true, data: rows, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

/** Admin: who a file was sent to (used when editing). */
exports.recipients = asyncHandler(async (req, res) => {
  const [f] = await pool.query('SELECT id FROM shared_files WHERE id = ?', [req.params.id]);
  if (!f.length) throw new ApiError(404, 'File not found.');
  const [rows] = await pool.query(
    `SELECT u.id, u.first_name, u.last_name, u.student_id FROM shared_file_recipients r
     JOIN users u ON u.id = r.user_id WHERE r.file_id = ? ORDER BY u.last_name, u.first_name`, [req.params.id]);
  res.json({ success: true, data: rows });
});

/** Admin: upload a file and choose who gets it. */
exports.create = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Please choose a file to upload.');
  const { title, description } = req.body;
  const { sendAll, ids } = parseRecipients(req.body);

  let fileId;
  const conn = await pool.getConnection();
  try {
    if (!sendAll) await checkStudents(conn, ids);
    await conn.beginTransaction();
    const [r] = await conn.query(
      `INSERT INTO shared_files (title, description, send_to_all, original_name, stored_name, mime_type, file_size, uploaded_by)
       VALUES (?,?,?,?,?,?,?,?)`,
      [title, description || null, sendAll ? 1 : 0, req.file.originalname, req.file.filename, req.file.mimetype, req.file.size, req.user.id]);
    fileId = r.insertId;
    await saveRecipients(conn, fileId, ids);
    await conn.commit();
  } catch (e) {
    await conn.rollback().catch(() => {});
    removeFile(req.file.filename); // don't leave an orphan on disk
    throw e;
  } finally {
    conn.release();
  }

  const [rows] = await pool.query(
    `SELECT ${COLUMNS} FROM shared_files f LEFT JOIN users u ON u.id = f.uploaded_by WHERE f.id = ?`, [fileId]);
  res.status(201).json({ success: true, message: 'File uploaded.', data: rows[0] });
});

/** Admin: edit title, description and recipients. */
exports.update = asyncHandler(async (req, res) => {
  const { sendAll, ids } = parseRecipients(req.body);
  const conn = await pool.getConnection();
  try {
    if (!sendAll) await checkStudents(conn, ids);
    await conn.beginTransaction();
    const [r] = await conn.query('UPDATE shared_files SET title = ?, description = ?, send_to_all = ? WHERE id = ?',
      [req.body.title, req.body.description || null, sendAll ? 1 : 0, req.params.id]);
    if (!r.affectedRows) throw new ApiError(404, 'File not found.');
    await saveRecipients(conn, req.params.id, ids);
    await conn.commit();
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally {
    conn.release();
  }
  res.json({ success: true, message: 'File updated.' });
});

/** Admin: delete the record and the file on disk. */
exports.remove = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT stored_name FROM shared_files WHERE id = ?', [req.params.id]);
  if (!rows.length) throw new ApiError(404, 'File not found.');
  await pool.query('DELETE FROM shared_files WHERE id = ?', [req.params.id]);
  removeFile(rows[0].stored_name);
  res.json({ success: true, message: 'File deleted.' });
});

/** Download, or ?inline=1 to view in the browser (PDF, images, text only). Students need to be a recipient. */
exports.download = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    'SELECT original_name, stored_name, mime_type, send_to_all FROM shared_files WHERE id = ?', [req.params.id]);
  if (!rows.length) throw new ApiError(404, 'File not found.');
  const { original_name, stored_name, mime_type, send_to_all } = rows[0];

  if (req.user.role === 'student' && !send_to_all) {
    const [a] = await pool.query('SELECT 1 FROM shared_file_recipients WHERE file_id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (!a.length) throw new ApiError(404, 'File not found.');
  }

  const file = storedPath(stored_name);
  if (!fs.existsSync(file)) throw new ApiError(404, 'File is no longer available.');

  if (req.query.inline === '1' && INLINE_OK.has(mime_type)) {
    res.setHeader('Content-Type', mime_type);
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(original_name)}`);
    return res.sendFile(file);
  }
  res.download(file, original_name);
});