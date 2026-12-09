const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const asyncHandler = require('./asyncHandler');

exports.authenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ success: false, message: 'Authentication required.' });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired token.' });
  }

  const [rows] = await pool.query(
    'SELECT id, student_id, first_name, last_name, email, role, course, year_level, phone, is_active FROM users WHERE id = ?',
    [payload.id]
  );
  if (!rows.length || !rows[0].is_active) {
    return res.status(401).json({ success: false, message: 'Account not found or deactivated.' });
  }
  req.user = rows[0];
  next();
});

exports.authorize = (...roles) => (req, res, next) =>
  roles.includes(req.user.role)
    ? next()
    : res.status(403).json({ success: false, message: 'You do not have permission to perform this action.' });