const path = require('path');
const pool = require('../config/db');
const asyncHandler = require('../middleware/asyncHandler');
const ApiError = require('../utils/ApiError');
const { classify } = require('../services/classifier');
const { resolveTypeId } = require('../services/documentService');

exports.list = asyncHandler(async (req, res) => {
  const { confirmed } = req.query;
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 10));
  const where = confirmed === 'true' ? 'WHERE d.is_confirmed = 1' : confirmed === 'false' ? 'WHERE d.is_confirmed = 0' : '';

  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM uploaded_documents d ${where}`);
  const [rows] = await pool.query(
    `SELECT d.id, d.request_id, d.original_name, d.mime_type, d.confidence, d.classification_method, d.is_confirmed,
            d.confirmed_at, d.created_at, pt.name AS predicted_type, ct.name AS confirmed_type,
            CONCAT(u.first_name,' ',u.last_name) AS student_name, r.student_id_number,
            dt.name AS requested_type, LEFT(d.extracted_text, 300) AS text_preview
     FROM uploaded_documents d
     JOIN document_requests r ON r.id = d.request_id
     JOIN users u ON u.id = r.user_id
     JOIN document_types dt ON dt.id = r.document_type_id
     LEFT JOIN document_types pt ON pt.id = d.predicted_type_id
     LEFT JOIN document_types ct ON ct.id = d.confirmed_type_id
     ${where} ORDER BY d.created_at DESC LIMIT ? OFFSET ?`, [limit, (page - 1) * limit]);

  const [[summary]] = await pool.query(
    `SELECT COUNT(*) AS total_documents, SUM(is_confirmed) AS confirmed,
            SUM(is_confirmed = 1 AND predicted_type_id = confirmed_type_id) AS correct_predictions
     FROM uploaded_documents`);
  res.json({ success: true, data: rows, summary, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

/** Admin confirms the prediction, or corrects it by passing document_type_id. */
exports.confirm = asyncHandler(async (req, res) => {
  const [docs] = await pool.query('SELECT id, predicted_type_id FROM uploaded_documents WHERE id = ?', [req.params.id]);
  if (!docs.length) throw new ApiError(404, 'Document not found.');
  const typeId = req.body.document_type_id || docs[0].predicted_type_id;
  if (!typeId) throw new ApiError(400, 'Please choose a document type.');
  const [t] = await pool.query('SELECT id FROM document_types WHERE id = ?', [typeId]);
  if (!t.length) throw new ApiError(400, 'Document type not found.');
  await pool.query('UPDATE uploaded_documents SET is_confirmed=1, confirmed_type_id=?, confirmed_by=?, confirmed_at=NOW() WHERE id=?',
    [typeId, req.user.id, req.params.id]);
  res.json({ success: true, message: 'Classification confirmed.' });
});

exports.reclassify = asyncHandler(async (req, res) => {
  const [docs] = await pool.query('SELECT extracted_text, original_name FROM uploaded_documents WHERE id = ?', [req.params.id]);
  if (!docs.length) throw new ApiError(404, 'Document not found.');
  const result = await classify(`${docs[0].original_name} ${docs[0].extracted_text || ''}`);
  const typeId = await resolveTypeId(pool, result.category);
  await pool.query('UPDATE uploaded_documents SET predicted_type_id=?, confidence=?, classification_method=?, is_confirmed=0, confirmed_type_id=NULL WHERE id=?',
    [typeId, result.confidence, result.method, req.params.id]);
  res.json({ success: true, message: 'Document re-classified.', data: result });
});

exports.download = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT d.original_name, d.stored_name, r.user_id FROM uploaded_documents d
     JOIN document_requests r ON r.id = d.request_id WHERE d.id = ?`, [req.params.id]);
  if (!rows.length || (req.user.role === 'student' && rows[0].user_id !== req.user.id)) throw new ApiError(404, 'File not found.');
  res.download(path.join(__dirname, '..', 'uploads', path.basename(rows[0].stored_name)), rows[0].original_name);
});