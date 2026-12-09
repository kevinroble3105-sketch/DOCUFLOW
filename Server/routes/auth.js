const router = require('express').Router();
const { body } = require('express-validator');
const c = require('../controllers/authController');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');

const password = body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters.')
  .matches(/[A-Za-z]/).withMessage('Password needs a letter.').matches(/\d/).withMessage('Password needs a number.');

router.post('/register', [
  body('student_id').trim().isLength({ min: 3, max: 30 }).withMessage('Student ID is required.'),
  body('first_name').trim().notEmpty().withMessage('First name is required.').isLength({ max: 60 }),
  body('last_name').trim().notEmpty().withMessage('Last name is required.').isLength({ max: 60 }),
  body('email').trim().isEmail().withMessage('Valid email is required.').normalizeEmail(),
  password,
  body('course').trim().notEmpty().withMessage('Course is required.'),
  body('year_level').trim().notEmpty().withMessage('Year level is required.'),
  body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 30 })
], validate, c.register);

router.post('/login', [
  body('email').trim().isEmail().withMessage('Valid email is required.').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required.'),
  body('portal').optional().isIn(['student', 'admin'])
], validate, c.login);

router.get('/me', authenticate, c.me);
router.put('/profile', authenticate, [
  body('first_name').trim().notEmpty().isLength({ max: 60 }),
  body('last_name').trim().notEmpty().isLength({ max: 60 }),
  body('course').optional({ values: 'falsy' }).trim(),
  body('year_level').optional({ values: 'falsy' }).trim(),
  body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 30 })
], validate, c.updateProfile);
router.put('/password', authenticate, [
  body('current_password').notEmpty(),
  body('new_password').isLength({ min: 8 }).matches(/[A-Za-z]/).matches(/\d/)
    .withMessage('New password must be 8+ characters with a letter and a number.')
], validate, c.changePassword);

module.exports = router;