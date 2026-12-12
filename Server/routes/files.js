const router = require('express').Router();
const { body, param } = require('express-validator');
const c = require('../controllers/fileController');
const validate = require('../middleware/validate');
const { uploadShared } = require('../middleware/uploadShared');
const { authenticate, authorize } = require('../middleware/auth');

const id = param('id').isInt().withMessage('Invalid id.');
const fields = [
  body('title').trim().notEmpty().withMessage('Title is required.').isLength({ max: 150 }).withMessage('Title is too long (max 150).'),
  body('description').optional({ values: 'falsy' }).trim().isLength({ max: 500 }).withMessage('Description is too long (max 500).')
];

router.use(authenticate);
router.get('/', c.list);                                   // students + admins
router.get('/:id/download', id, validate, c.download);     // students + admins
router.get('/:id/recipients', authorize('admin'), id, validate, c.recipients);
router.post('/', authorize('admin'), uploadShared.single('file'), fields, validate, c.create);
router.put('/:id', authorize('admin'), id, fields, validate, c.update);
router.delete('/:id', authorize('admin'), id, validate, c.remove);

module.exports = router;