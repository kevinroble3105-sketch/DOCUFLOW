const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');
const ApiError = require('../utils/ApiError');

// Admin-uploaded files live in their own folder, separate from request attachments.
const dir = path.join(__dirname, '..', 'uploads', 'shared');
fs.mkdirSync(dir, { recursive: true });

const OFFICE = 'application/vnd.openxmlformats-officedocument';
const ALLOWED = {
  '.pdf': ['application/pdf'],
  '.doc': ['application/msword'],
  '.docx': [`${OFFICE}.wordprocessingml.document`],
  '.xls': ['application/vnd.ms-excel'],
  '.xlsx': [`${OFFICE}.spreadsheetml.sheet`],
  '.ppt': ['application/vnd.ms-powerpoint'],
  '.pptx': [`${OFFICE}.presentationml.presentation`],
  '.txt': ['text/plain'],
  '.csv': ['text/csv', 'application/vnd.ms-excel', 'application/csv'],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.png': ['image/png'],
  '.zip': ['application/zip', 'application/x-zip-compressed']
};

exports.ALLOWED_EXTENSIONS = Object.keys(ALLOWED);
exports.dir = dir;

exports.uploadShared = multer({
  storage: multer.diskStorage({
    destination: dir,
    filename: (req, file, cb) =>
      cb(null, crypto.randomBytes(16).toString('hex') + path.extname(file.originalname).toLowerCase())
  }),
  limits: { fileSize: (Number(process.env.MAX_SHARED_FILE_MB) || 20) * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED[ext] || !ALLOWED[ext].includes(file.mimetype)) {
      return cb(new ApiError(400, `Invalid file type. Allowed: ${Object.keys(ALLOWED).join(', ')}`));
    }
    cb(null, true);
  }
});