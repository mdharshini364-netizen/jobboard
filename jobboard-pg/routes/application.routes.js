const router = require('express').Router();
const { applyToJob, getMyApplications, getJobApplications, updateApplicationStatus, withdrawApplication } = require('../controllers/application.controller');
const { protect } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/role.middleware');

router.post('/', protect, authorize('candidate'), applyToJob);
router.get('/me', protect, authorize('candidate'), getMyApplications);
router.delete('/:id/withdraw', protect, authorize('candidate'), withdrawApplication);
router.get('/job/:jobId', protect, authorize('employer', 'admin'), getJobApplications);
router.patch('/:id/status', protect, authorize('employer', 'admin'), updateApplicationStatus);

module.exports = router;
