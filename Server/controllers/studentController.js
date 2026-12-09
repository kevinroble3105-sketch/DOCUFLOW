const pool = require('../config/db');
const asyncHandler = require('../middleware/asyncHandler');
const ApiError = require('../utils/ApiError');

exports.list = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 10));
  const where = ["u.role = 'student'"];
  const params = [];
  if (req.query.search) {
    where.push(`(CONCAT(u.first_name,' ',u.last_name) LIKE ? OR u.student_id LIKE ? OR u.email LIKE ?)`);
    params.push(...Array(3).fill(`%${req.query.search}%`));
  }
  const clause = `WHERE ${where.join(' AND ')}`;
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM users u ${clause}`, params);
  const [rows] = await pool.query(
    `SELECT u.id, u.student_id, u.first_name, u.last_name, u.email, u.course, u.year_level, u.phone, u.is_active, u.created_at,
            (SELECT COUNT(*) FROM document_requests r WHERE r.user_id = u.id) AS request_count
     FROM users u ${clause} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`, [...params, limit, (page - 1) * limit]);
  res.json({ success: true, data: rows, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.toggleActive = asyncHandler(async (req, res) => {
  const [r] = await pool.query("UPDATE users SET is_active = NOT is_active WHERE id = ? AND role = 'student'", [req.params.id]);
  if (!r.affectedRows) throw new ApiError(404, 'Student not found.');
  res.json({ success: true, message: 'Student account updated.' });
});