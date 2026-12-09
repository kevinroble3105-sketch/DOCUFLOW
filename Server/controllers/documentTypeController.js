const pool = require('../config/db');
const asyncHandler = require('../middleware/asyncHandler');
const ApiError = require('../utils/ApiError');

exports.list = asyncHandler(async (req, res) => {
  const all = req.user.role === 'admin' && req.query.all === 'true';
  const [rows] = await pool.query(`SELECT * FROM document_types ${all ? '' : 'WHERE is_active = 1'} ORDER BY name`);
  res.json({ success: true, data: rows });
});

exports.create = asyncHandler(async (req, res) => {
  const { name, description, requires_upload } = req.body;
  const [r] = await pool.query('INSERT INTO document_types (name, description, requires_upload) VALUES (?,?,?)',
    [name, description, requires_upload ? 1 : 0]);
  const [rows] = await pool.query('SELECT * FROM document_types WHERE id = ?', [r.insertId]);
  res.status(201).json({ success: true, message: 'Document type added.', data: rows[0] });
});

exports.update = asyncHandler(async (req, res) => {
  const { name, description, requires_upload } = req.body;
  const [r] = await pool.query('UPDATE document_types SET name=?, description=?, requires_upload=? WHERE id=?',
    [name, description, requires_upload ? 1 : 0, req.params.id]);
  if (!r.affectedRows) throw new ApiError(404, 'Document type not found.');
  const [rows] = await pool.query('SELECT * FROM document_types WHERE id = ?', [req.params.id]);
  res.json({ success: true, message: 'Document type updated.', data: rows[0] });
});

exports.toggle = asyncHandler(async (req, res) => {
  const [r] = await pool.query('UPDATE document_types SET is_active = NOT is_active WHERE id = ?', [req.params.id]);
  if (!r.affectedRows) throw new ApiError(404, 'Document type not found.');
  const [rows] = await pool.query('SELECT * FROM document_types WHERE id = ?', [req.params.id]);
  res.json({ success: true, message: rows[0].is_active ? 'Document type activated.' : 'Document type deactivated.', data: rows[0] });
});