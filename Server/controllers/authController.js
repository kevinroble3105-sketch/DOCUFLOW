const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const asyncHandler = require('../middleware/asyncHandler');
const ApiError = require('../utils/ApiError');

const publicUser = (u) => ({
  id: u.id, student_id: u.student_id, first_name: u.first_name, last_name: u.last_name,
  email: u.email, role: u.role, course: u.course, year_level: u.year_level, phone: u.phone
});
const sign = (u) => jwt.sign({ id: u.id, role: u.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

exports.register = asyncHandler(async (req, res) => {
  const { student_id, first_name, last_name, email, password, course, year_level, phone } = req.body;
  const [dup] = await pool.query('SELECT id FROM users WHERE email = ? OR student_id = ?', [email, student_id]);
  if (dup.length) throw new ApiError(409, 'Email or student ID is already registered.');

  const hash = await bcrypt.hash(password, 12);
  const [r] = await pool.query(
    `INSERT INTO users (student_id, first_name, last_name, email, password_hash, role, course, year_level, phone)
     VALUES (?,?,?,?,?,'student',?,?,?)`,
    [student_id, first_name, last_name, email, hash, course, year_level, phone || null]
  );
  const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [r.insertId]);
  res.status(201).json({ success: true, message: 'Registration successful.', data: { token: sign(rows[0]), user: publicUser(rows[0]) } });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password, portal } = req.body; // portal: 'admin' | 'student' (optional)
  const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) throw new ApiError(401, 'Invalid email or password.');
  if (!user.is_active) throw new ApiError(403, 'Your account has been deactivated.');
  if (portal && portal !== user.role) throw new ApiError(403, `This account cannot sign in to the ${portal} portal.`);
  res.json({ success: true, message: 'Login successful.', data: { token: sign(user), user: publicUser(user) } });
});

exports.me = (req, res) => res.json({ success: true, data: publicUser(req.user) });

exports.updateProfile = asyncHandler(async (req, res) => {
  const { first_name, last_name, course, year_level, phone } = req.body;
  await pool.query(
    'UPDATE users SET first_name=?, last_name=?, course=COALESCE(?,course), year_level=COALESCE(?,year_level), phone=? WHERE id=?',
    [first_name, last_name, course || null, year_level || null, phone || null, req.user.id]
  );
  const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
  res.json({ success: true, message: 'Profile updated.', data: publicUser(rows[0]) });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const { current_password, new_password } = req.body;
  const [rows] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  if (!(await bcrypt.compare(current_password, rows[0].password_hash))) throw new ApiError(400, 'Current password is incorrect.');
  await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(new_password, 12), req.user.id]);
  res.json({ success: true, message: 'Password changed.' });
});