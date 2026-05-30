const router = require('express').Router();
const { getJobs, getFeaturedJobs, getJobById, getEmployerJobs, createJob, updateJob, deleteJob } = require('../controllers/job.controller');
const { protect } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/role.middleware');
const { createJobRules, updateJobRules, handleValidation } = require('../validators/job.validator');

router.get('/', getJobs);
router.get('/featured', getFeaturedJobs);
router.get('/employer/me', protect, authorize('employer', 'admin'), getEmployerJobs);
router.get('/:id', getJobById);
router.post('/', protect, authorize('employer', 'admin'), createJobRules, handleValidation, createJob);
router.put('/:id', protect, authorize('employer', 'admin'), updateJobRules, handleValidation, updateJob);
router.delete('/:id', protect, authorize('employer', 'admin'), deleteJob);

module.exports = router;
