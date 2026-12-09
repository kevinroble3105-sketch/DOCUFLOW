const pool = require('../config/db');
const asyncHandler = require('../middleware/asyncHandler');

exports.list = asyncHandler(async (req, res) => {
  const unreadOnly = req.query.unread === 'true' ? 'AND is_read = 0' : '';
  const [rows] = await pool.query(`SELECT * FROM notifications WHERE user_id = ? ${unreadOnly} ORDER BY created_at DESC, id DESC LIMIT 100`, [req.user.id]);
  const [[{ unread }]] = await pool.query('SELECT COUNT(*) AS unread FROM notifications WHERE user_id = ? AND is_read = 0', [req.user.id]);
  res.json({ success: true, data: rows, unread });
});

exports.markRead = asyncHandler(async (req, res) => {
  await pool.query('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  res.json({ success: true, message: 'Notification marked as read.' });
});

exports.markAllRead = asyncHandler(async (req, res) => {
  await pool.query('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user.id]);
  res.json({ success: true, message: 'All notifications marked as read.' });
});