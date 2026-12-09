const fs = require('fs');
const { validationResult } = require('express-validator');

module.exports = (req, res, next) => {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();
  if (req.file) fs.unlink(req.file.path, () => {}); // discard upload if the form is invalid
  return res.status(422).json({
    success: false,
    message: 'Validation failed.',
    errors: errors.array().map((e) => ({ field: e.path, message: e.msg }))
  });
};