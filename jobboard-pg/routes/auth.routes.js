const router = require('express').Router();
const { register, login, getMe, changePassword, forgotPassword, resetPassword } = require('../controllers/auth.controller');
const { protect } = require('../middleware/auth.middleware');
const { registerRules, loginRules, changePasswordRules, forgotPasswordRules, resetPasswordRules, handleValidation } = require('../validators/auth.validator');

router.post('/register', registerRules, handleValidation, register);
router.post('/login', loginRules, handleValidation, login);
router.post('/forgot-password', forgotPasswordRules, handleValidation, forgotPassword);
router.post('/reset-password/:token', resetPasswordRules, handleValidation, resetPassword);
router.get('/me', protect, getMe);
router.put('/change-password', protect, changePasswordRules, handleValidation, changePassword);

module.exports = router;
