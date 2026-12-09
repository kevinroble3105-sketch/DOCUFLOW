const router = require('express').Router();
const { param } = require('express-validator');
const c = require('../controllers/studentController');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate, authorize('admin'));
router.get('/', c.list);
router.patch('/:id/toggle', param('id').isInt(), validate, c.toggleActive);

module.exports = router;