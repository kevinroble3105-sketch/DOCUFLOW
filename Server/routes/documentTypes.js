const router = require('express').Router();
const { body, param } = require('express-validator');
const c = require('../controllers/documentTypeController');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');

const fields = [
  body('name').trim().notEmpty().withMessage('Name is required.').isLength({ max: 100 }),
  body('description').trim().notEmpty().withMessage('Description is required.').isLength({ max: 500 }),
  body('requires_upload').optional().isBoolean()
];
const id = param('id').isInt().withMessage('Invalid id.');
//
router.use(authenticate);
router.get('/', c.list);
router.post('/', authorize('admin'), fields, validate, c.create);
router.put('/:id', authorize('admin'), id, fields, validate, c.update);
router.patch('/:id/toggle', authorize('admin'), id, validate, c.toggle);

module.exports = router;