const router = require('express').Router();
const { body, param } = require('express-validator');
const c = require('../controllers/classificationController');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');

const id = param('id').isInt().withMessage('Invalid id.');

router.use(authenticate);
router.get('/', authorize('admin'), c.list);
router.get('/:id/download', id, validate, c.download);   // owner or admin
router.patch('/:id', authorize('admin'), id, body('document_type_id').optional().isInt(), validate, c.confirm);
router.post('/:id/reclassify', authorize('admin'), id, validate, c.reclassify);

module.exports = router;