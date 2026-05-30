const router = require('express').Router();
const { getCompanies, getCompanyById, createCompany, updateCompany, getMyCompany } = require('../controllers/company.controller');
const { protect } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/role.middleware');

router.get('/', getCompanies);
router.get('/me/profile', protect, authorize('employer', 'admin'), getMyCompany);
router.get('/:id', getCompanyById);
router.post('/', protect, authorize('employer', 'admin'), createCompany);
router.put('/:id', protect, authorize('employer', 'admin'), updateCompany);

module.exports = router;
