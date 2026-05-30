const router = require('express').Router();
const { getProfile, updateProfile, deleteAccount } = require('../controllers/user.controller');
const { protect } = require('../middleware/auth.middleware');

router.get('/profile', protect, getProfile);
router.put('/profile', protect, updateProfile);
router.delete('/me', protect, deleteAccount);

module.exports = router;
