const { pool } = require('../config/db');
const slugify = require('slugify');
const paginate = require('../utils/paginate');
const logger = require('../utils/logger');

exports.getJobs = async (req, res, next) => {
  try {
    const { limit, offset, getPaginationMeta } = paginate(req.query);
    const conditions = ["j.status = 'active'"];
    const params = [];
    let i = 1;

    if (req.query.search) { conditions.push(`(j.title ILIKE $${i} OR j.description ILIKE $${i})`); params.push(`%${req.query.search}%`); i++; }
    if (req.query.location) { conditions.push(`j.location ILIKE $${i}`); params.push(`%${req.query.location}%`); i++; }
    if (req.query.type) { conditions.push(`j.type = $${i}`); params.push(req.query.type); i++; }
    if (req.query.category) { conditions.push(`j.category = $${i}`); params.push(req.query.category); i++; }
    if (req.query.experience) { conditions.push(`j.experience = $${i}`); params.push(req.query.experience); i++; }
    if (req.query.remote === 'true') { conditions.push(`j.is_remote = true`); }

    const where = conditions.join(' AND ');
    const countResult = await pool.query(`SELECT COUNT(*) FROM jobs j WHERE ${where}`, params);
    const total = parseInt(countResult.rows[0].count);

    params.push(limit, offset);
    const result = await pool.query(
      `SELECT j.*, c.name as company_name, c.logo as company_logo, c.location as company_location, c.industry as company_industry
       FROM jobs j LEFT JOIN companies c ON j.company_id = c.id
       WHERE ${where} ORDER BY j.is_featured DESC, j.created_at DESC
       LIMIT $${i} OFFSET $${i + 1}`,
      params
    );

    res.json({ success: true, ...getPaginationMeta(total), jobs: result.rows });
  } catch (err) { next(err); }
};

exports.getFeaturedJobs = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT j.*, c.name as company_name, c.logo as company_logo, c.location as company_location
       FROM jobs j LEFT JOIN companies c ON j.company_id = c.id
       WHERE j.status = 'active' AND j.is_featured = true ORDER BY j.created_at DESC LIMIT 6`
    );
    res.json({ success: true, jobs: result.rows });
  } catch (err) { next(err); }
};

exports.getJobById = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT j.*, c.name as company_name, c.logo as company_logo, c.location as company_location,
              c.description as company_description, c.website as company_website, c.industry as company_industry,
              c.size as company_size, c.founded as company_founded,
              u.name as employer_name, u.avatar as employer_avatar, u.email as employer_email
       FROM jobs j
       LEFT JOIN companies c ON j.company_id = c.id
       LEFT JOIN users u ON j.employer_id = u.id
       WHERE j.id = $1 AND j.status != 'archived'`,
      [req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ success: false, message: 'Job not found.' });

    await pool.query('UPDATE jobs SET views = views + 1 WHERE id = $1', [req.params.id]);
    res.json({ success: true, job: result.rows[0] });
  } catch (err) { next(err); }
};

exports.getEmployerJobs = async (req, res, next) => {
  try {
    const { limit, offset, getPaginationMeta } = paginate(req.query);
    const params = [req.user.id];
    let where = 'j.employer_id = $1';
    if (req.query.status) { where += ' AND j.status = $2'; params.push(req.query.status); }

    const countResult = await pool.query(`SELECT COUNT(*) FROM jobs j WHERE ${where}`, params);
    const total = parseInt(countResult.rows[0].count);

    params.push(limit, offset);
    const i = params.length;
    const result = await pool.query(
      `SELECT j.*, c.name as company_name, c.logo as company_logo,
              (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) as application_count
       FROM jobs j LEFT JOIN companies c ON j.company_id = c.id
       WHERE ${where} ORDER BY j.created_at DESC LIMIT $${i - 1} OFFSET $${i}`,
      params
    );
    res.json({ success: true, ...getPaginationMeta(total), jobs: result.rows });
  } catch (err) { next(err); }
};

exports.createJob = async (req, res, next) => {
  try {
    const company = await pool.query('SELECT id FROM companies WHERE owner_id = $1', [req.user.id]);
    if (!company.rows[0]) return res.status(400).json({ success: false, message: 'Please create a company profile before posting jobs.' });

    const { title, description, requirements, benefits, location, is_remote, type, category, experience, skills, salary_min, salary_max, application_deadline } = req.body;
    const slug = `${slugify(title, { lower: true, strict: true })}-${Date.now()}`;

    const result = await pool.query(
      `INSERT INTO jobs (title, slug, description, requirements, benefits, company_id, employer_id, location, is_remote, type, category, experience, skills, salary_min, salary_max, application_deadline)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,
      [title, slug, description, requirements, benefits, company.rows[0].id, req.user.id, location, is_remote || false, type, category, experience, skills || [], salary_min, salary_max, application_deadline]
    );

    logger.info(`Job created: ${title} by ${req.user.email}`);
    res.status(201).json({ success: true, message: 'Job posted successfully.', job: result.rows[0] });
  } catch (err) { next(err); }
};

exports.updateJob = async (req, res, next) => {
  try {
    const job = await pool.query('SELECT employer_id FROM jobs WHERE id = $1', [req.params.id]);
    if (!job.rows[0]) return res.status(404).json({ success: false, message: 'Job not found.' });
    if (job.rows[0].employer_id !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Not authorized.' });

    const { title, description, requirements, benefits, location, is_remote, type, category, experience, skills, salary_min, salary_max, application_deadline, status } = req.body;
    const result = await pool.query(
      `UPDATE jobs SET title=COALESCE($1,title), description=COALESCE($2,description), requirements=COALESCE($3,requirements),
       benefits=COALESCE($4,benefits), location=COALESCE($5,location), is_remote=COALESCE($6,is_remote),
       type=COALESCE($7,type), category=COALESCE($8,category), experience=COALESCE($9,experience),
       skills=COALESCE($10,skills), salary_min=COALESCE($11,salary_min), salary_max=COALESCE($12,salary_max),
       application_deadline=COALESCE($13,application_deadline), status=COALESCE($14,status), updated_at=NOW()
       WHERE id = $15 RETURNING *`,
      [title, description, requirements, benefits, location, is_remote, type, category, experience, skills, salary_min, salary_max, application_deadline, status, req.params.id]
    );
    res.json({ success: true, message: 'Job updated successfully.', job: result.rows[0] });
  } catch (err) { next(err); }
};

exports.deleteJob = async (req, res, next) => {
  try {
    const job = await pool.query('SELECT employer_id FROM jobs WHERE id = $1', [req.params.id]);
    if (!job.rows[0]) return res.status(404).json({ success: false, message: 'Job not found.' });
    if (job.rows[0].employer_id !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Not authorized.' });

    await pool.query("UPDATE jobs SET status = 'archived', updated_at = NOW() WHERE id = $1", [req.params.id]);
    res.json({ success: true, message: 'Job removed successfully.' });
  } catch (err) { next(err); }
};
