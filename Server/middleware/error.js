const multer = require('multer');

exports.notFound = (req, res) =>
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });

exports.errorHandler = (err, req, res, next) => { // eslint-disable-line no-unused-vars
  let status = err.status || 500;
  let message = err.message;

  if (err instanceof multer.MulterError) {
    status = 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large.' : err.message;
  } else if (err.code === 'ER_DUP_ENTRY') {
    status = 409;
    message = 'A record with that value already exists.';
  } else if (status === 500) {
    console.error(err);
    message = 'Internal server error.';
  }
  res.status(status).json({ success: false, message });
};