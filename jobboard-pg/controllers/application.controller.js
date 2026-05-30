const { pool } = require('../config/db');
const paginate = require('../utils/paginate');
const logger = require('../utils/logger');

exports.applyToJob = async (req, res, next) => {
  try {
    const { job_id, cover_letter } = req.body;

    const job = await pool.query("SELECT * FROM jobs WHERE id = $1 AND status = 'active'", [job_id]);
    if (!job.rows[0]) return res.status(404).json({ success: false, message: 'Job not found or no longer active.' });

    if (job.rows[0].application_deadline && new Date() > new Date(job.rows[0].application_deadline)) {
      return res.status(400).json({ success: false, message: 'Application deadline has passed.' });
    }

    const existing = await pool.query('SELECT id FROM applications WHERE job_id = $1 AND candidate_id = $2', [job_id, req.user.id]);
    if (existing.rows[0]) return res.status(409).json({ success: false, message: 'You have already applied to this job.' });

    if (!req.user.resume) return res.status(400).json({ success: false, message: 'Please add a resume to your profile before applying.' });

    const result = await pool.query(
      `INSERT INTO applications (job_id, candidate_id, employer_id, resume, resume_name, cover_letter)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [job_id, req.user.id, job.rows[0].employer_id, req.user.resume, req.user.resume_name, cover_letter]
    );

    await pool.query('UPDATE jobs SET application_count = application_count + 1 WHERE id = $1', [job_id]);

    logger.info(`Application submitted: ${req.user.email} → job ${job_id}`);
    res.status(201).json({ success: true, message: 'Application submitted successfully.', application: result.rows[0] });
  } catch (err) { next(err); }
};

exports.getMyApplications = async (req, res, next) => {
  try {
    const { limit, offset, getPaginationMeta } = paginate(req.query);
    const params = [req.user.id];
    let where = 'a.candidate_id = $1';
    if (req.query.status) { where += ' AND a.status = $2'; params.push(req.query.status); }

    const countResult = await pool.query(`SELECT COUNT(*) FROM applications a WHERE ${where}`, params);
    const total = parseInt(countResult.rows[0].count);

    const i = params.length + 1;
    params.push(limit, offset);
    const result = await pool.query(
      `SELECT a.*, j.title as job_title, j.type as job_type, j.location as job_location,
              j.salary_min, j.salary_max, j.status as job_status,
              c.name as company_name, c.logo as company_logo
       FROM applications a
       LEFT JOIN jobs j ON a.job_id = j.id
       LEFT JOIN companies c ON j.company_id = c.id
       WHERE ${where} ORDER BY a.created_at DESC LIMIT $${i} OFFSET $${i + 1}`,
      params
    );
    res.json({ success: true, ...getPaginationMeta(total), applications: result.rows });
  } catch (err) { next(err); }
};

exports.getJobApplications = async (req, res, next) => {
  try {
    const job = await pool.query('SELECT employer_id FROM jobs WHERE id = $1', [req.params.jobId]);
    if (!job.rows[0]) return res.status(404).json({ success: false, message: 'Job not found.' });
    if (job.rows[0].employer_id !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Not authorized.' });

    const { limit, offset, getPaginationMeta } = paginate(req.query);
    const params = [req.params.jobId];
    let where = 'a.job_id = $1';
    if (req.query.status) { where += ' AND a.status = $2'; params.push(req.query.status); }

    const countResult = await pool.query(`SELECT COUNT(*) FROM applications a WHERE ${where}`, params);
    const total = parseInt(countResult.rows[0].count);

    const i = params.length + 1;
    params.push(limit, offset);
    const result = await pool.query(
      `SELECT a.*, u.name as candidate_name, u.email as candidate_email, u.avatar as candidate_avatar,
              u.bio, u.skills, u.location as candidate_location, u.experience, u.linkedin, u.github
       FROM applications a LEFT JOIN users u ON a.candidate_id = u.id
       WHERE ${where} ORDER BY a.created_at DESC LIMIT $${i} OFFSET $${i + 1}`,
      params
    );
    res.json({ success: true, ...getPaginationMeta(total), applications: result.rows });
  } catch (err) { next(err); }
};

exports.updateApplicationStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const VALID = ['pending', 'reviewed', 'shortlisted', 'rejected', 'hired'];
    if (!VALID.includes(status)) return res.status(400).json({ success: false, message: 'Invalid status.' });

    const app = await pool.query('SELECT a.*, j.employer_id FROM applications a LEFT JOIN jobs j ON a.job_id = j.id WHERE a.id = $1', [req.params.id]);
    if (!app.rows[0]) return res.status(404).json({ success: false, message: 'Application not found.' });
    if (app.rows[0].employer_id !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Not authorized.' });

    const result = await pool.query('UPDATE applications SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *', [status, req.params.id]);
    res.json({ success: true, message: 'Status updated.', application: result.rows[0] });
  } catch (err) { next(err); }
};

exports.withdrawApplication = async (req, res, next) => {
  try {
    const app = await pool.query('SELECT * FROM applications WHERE id = $1', [req.params.id]);
    if (!app.rows[0]) return res.status(404).json({ success: false, message: 'Application not found.' });
    if (app.rows[0].candidate_id !== req.user.id) return res.status(403).json({ success: false, message: 'Not authorized.' });
    if (['hired', 'rejected'].includes(app.rows[0].status)) return res.status(400).json({ success: false, message: 'Cannot withdraw a finalised application.' });

    await pool.query("UPDATE applications SET status = 'rejected', withdrawn_at = NOW() WHERE id = $1", [req.params.id]);
    await pool.query('UPDATE jobs SET application_count = application_count - 1 WHERE id = $1', [app.rows[0].job_id]);
    res.json({ success: true, message: 'Application withdrawn.' });
  } catch (err) { next(err); }
};
