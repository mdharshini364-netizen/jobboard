const { body, validationResult } = require('express-validator');

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map((e) => ({ field: e.path, message: e.msg })),
    });
  }
  next();
};

const registerRules = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 80 }),
  body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters').matches(/\d/).withMessage('Password must contain at least one number'),
  body('role').optional().isIn(['candidate', 'employer']).withMessage('Role must be candidate or employer'),
];

const loginRules = [
  body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
];

const changePasswordRules = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword').isLength({ min: 6 }).withMessage('Must be at least 6 characters').matches(/\d/).withMessage('Must contain a number'),
];

const forgotPasswordRules = [body('email').trim().isEmail().normalizeEmail()];
const resetPasswordRules = [body('password').isLength({ min: 6 }).matches(/\d/)];

module.exports = { handleValidation, registerRules, loginRules, changePasswordRules, forgotPasswordRules, resetPasswordRules };
