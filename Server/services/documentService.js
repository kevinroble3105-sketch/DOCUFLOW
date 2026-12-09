const fs = require('fs/promises');
const path = require('path');
const pool = require('../config/db');
const ApiError = require('../utils/ApiError');
const { classify, FALLBACK } = require('./classifier');

const SIGNATURES = {
  '.pdf': [Buffer.from('%PDF')],
  '.png': [Buffer.from([0x89, 0x50, 0x4e, 0x47])],
  '.jpg': [Buffer.from([0xff, 0xd8, 0xff])],
  '.jpeg': [Buffer.from([0xff, 0xd8, 0xff])],
  '.docx': [Buffer.from([0x50, 0x4b, 0x03, 0x04])]
};

/** Verify the real file content matches its extension (blocks renamed executables, etc.). */
async function verifySignature(filePath, ext) {
  const buf = await fs.readFile(filePath);
  if (ext === '.txt') {
    if (buf.includes(0)) throw new ApiError(400, 'Invalid text file.');
    return;
  }
  const ok = (SIGNATURES[ext] || []).some((sig) => buf.subarray(0, sig.length).equals(sig));
  if (!ok) throw new ApiError(400, 'File content does not match its extension.');
}

async function extractText(filePath, ext) {
  try {
    if (ext === '.txt') return await fs.readFile(filePath, 'utf8');
    if (ext === '.pdf') {
      const pdf = require('pdf-parse');
      return (await pdf(await fs.readFile(filePath))).text || '';
    }
    if (ext === '.docx') {
      const mammoth = require('mammoth');
      return (await mammoth.extractRawText({ path: filePath })).value || '';
    }
    // Images: OCR only if the optional tesseract.js package is installed.
    const Tesseract = require('tesseract.js');
    return (await Tesseract.recognize(filePath, 'eng')).data.text || '';
  } catch (e) {
    console.warn('Text extraction skipped:', e.message);
    return '';
  }
}

async function resolveTypeId(conn, categoryName) {
  let [rows] = await conn.query('SELECT id FROM document_types WHERE name = ?', [categoryName]);
  if (!rows.length) [rows] = await conn.query('SELECT id FROM document_types WHERE name = ?', [FALLBACK]);
  return rows.length ? rows[0].id : null;
}

/** Validate, read and classify an uploaded file. Throws ApiError on invalid files. */
async function analyzeFile(file) {
  const ext = path.extname(file.originalname).toLowerCase();
  await verifySignature(file.path, ext);
  const text = await extractText(file.path, ext);
  // The filename is also a useful signal (e.g. "TOR_juan.pdf").
  const result = await classify(`${file.originalname.replace(/[_\-.]+/g, ' ')} ${text}`);
  return { text: text.slice(0, 200000), ...result, predicted_type_id: await resolveTypeId(pool, result.category) };
}

async function saveUpload(conn, requestId, file, analysis) {
  const [r] = await conn.query(
    `INSERT INTO uploaded_documents
     (request_id, original_name, stored_name, mime_type, file_size, extracted_text, predicted_type_id, confidence, classification_method)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [requestId, file.originalname.slice(0, 255), file.filename, file.mimetype, file.size,
     analysis.text, analysis.predicted_type_id, analysis.confidence, analysis.method]
  );
  return r.insertId;
}

module.exports = { analyzeFile, saveUpload, resolveTypeId };