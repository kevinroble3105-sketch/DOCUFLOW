const router = require('express').Router();
const { body, param } = require('express-validator');
const c = require('../controllers/requestController');
const validate = require('../middleware/validate');
const upload = require('../middleware/upload');
const { authenticate, authorize } = require('../middleware/auth');

const id = param('id').isInt().withMessage('Invalid id.');
const remarks = body('remarks').optional({ values: 'falsy' }).trim().isLength({ max: 1000 });

router.use(authenticate);

router.get('/stats', c.stats);                       // student: own, admin: all
router.get('/mine', authorize('student'), c.listMine);
router.get('/', authorize('admin'), c.listAll);      // also serves as admin request history (filters)

router.post('/', authorize('student'), upload.single('file'), [
  body('document_type_id').isInt().withMessage('Please select a document type.'),
  body('student_id_number').trim().notEmpty().withMessage('Student ID is required.').isLength({ max: 30 }),
  body('course').trim().notEmpty().withMessage('Course is required.'),
  body('year_level').trim().notEmpty().withMessage('Year level is required.'),
  body('purpose').trim().isLength({ min: 3, max: 255 }).withMessage('Purpose is required (3-255 characters).'),
  body('additional_details').optional({ values: 'falsy' }).trim().isLength({ max: 2000 })
], validate, c.create);

router.get('/:id', id, validate, c.getOne);
router.post('/:id/documents', authorize('student'), id, upload.single('file'), validate, c.addDocument);
router.patch('/:id/status', authorize('admin'), id, [
  body('status').isIn(c.STATUSES).withMessage('Invalid status.'), remarks
], validate, c.updateStatus);
router.post('/:id/approve', authorize('admin'), id, remarks, validate, c.approve);
router.post('/:id/reject', authorize('admin'), id, [
  body('remarks').trim().notEmpty().withMessage('A rejection reason is required.').isLength({ max: 1000 })
], validate, c.reject);

module.exports = router;