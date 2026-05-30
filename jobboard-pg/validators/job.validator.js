const { body } = require('express-validator');
const { handleValidation } = require('./auth.validator');

const JOB_TYPES = ['full-time', 'part-time', 'contract', 'freelance', 'internship', 'remote'];
const CATEGORIES = ['engineering', 'design', 'marketing', 'sales', 'finance', 'operations', 'product', 'data', 'hr', 'customer-support', 'legal', 'other'];

const createJobRules = [
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 120 }),
  body('description').trim().notEmpty().isLength({ min: 50 }).withMessage('Description must be at least 50 characters'),
  body('type').isIn(JOB_TYPES).withMessage('Invalid job type'),
  body('category').isIn(CATEGORIES).withMessage('Invalid category'),
  body('location').if(body('is_remote').not().equals(true)).notEmpty().withMessage('Location required for non-remote jobs'),
];

const updateJobRules = [
  body('title').optional().trim().isLength({ max: 120 }),
  body('description').optional().isLength({ min: 50 }),
  body('type').optional().isIn(JOB_TYPES),
  body('category').optional().isIn(CATEGORIES),
  body('status').optional().isIn(['draft', 'active', 'closed', 'archived']),
];

module.exports = { createJobRules, updateJobRules, handleValidation };
