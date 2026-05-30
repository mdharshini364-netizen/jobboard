const { pool } = require('../config/db');
const slugify = require('slugify');
const paginate = require('../utils/paginate');

exports.getCompanies = async (req, res, next) => {
  try {
    const { limit, offset, getPaginationMeta } = paginate(req.query);
    const conditions = ['is_active = true'];
    const params = [];
    let i = 1;

    if (req.query.search) { conditions.push(`(name ILIKE $${i} OR description ILIKE $${i})`); params.push(`%${req.query.search}%`); i++; }
    if (req.query.industry) { conditions.push(`industry = $${i}`); params.push(req.query.industry); i++; }

    const where = conditions.join(' AND ');
    const countResult = await pool.query(`SELECT COUNT(*) FROM companies WHERE ${where}`, params);
    const total = parseInt(countResult.rows[0].count);

    params.push(limit, offset);
    const result = await pool.query(`SELECT * FROM companies WHERE ${where} ORDER BY created_at DESC LIMIT $${i} OFFSET $${i + 1}`, params);
    res.json({ success: true, ...getPaginationMeta(total), companies: result.rows });
  } catch (err) { next(err); }
};

exports.getCompanyById = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT c.*, u.name as owner_name, u.email as owner_email,
              (SELECT COUNT(*) FROM jobs j WHERE j.company_id = c.id AND j.status = 'active') as job_count
       FROM companies c LEFT JOIN users u ON c.owner_id = u.id
       WHERE c.id = $1 AND c.is_active = true`,
      [req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ success: false, message: 'Company not found.' });
    res.json({ success: true, company: result.rows[0] });
  } catch (err) { next(err); }
};

exports.createCompany = async (req, res, next) => {
  try {
    const existing = await pool.query('SELECT id FROM companies WHERE owner_id = $1', [req.user.id]);
    if (existing.rows[0]) return res.status(409).json({ success: false, message: 'You already have a company profile.' });

    const { name, description, website, email, phone, location, country, industry, size, founded, linkedin, twitter, github } = req.body;
    const slug = `${slugify(name, { lower: true, strict: true })}-${Date.now()}`;

    const result = await pool.query(
      `INSERT INTO companies (name, slug, description, website, email, phone, location, country, industry, size, founded, linkedin, twitter, github, owner_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
      [name, slug, description, website, email, phone, location, country, industry, size, founded, linkedin, twitter, github, req.user.id]
    );

    await pool.query('UPDATE users SET company_id = $1 WHERE id = $2', [result.rows[0].id, req.user.id]);
    res.status(201).json({ success: true, message: 'Company profile created.', company: result.rows[0] });
  } catch (err) { next(err); }
};

exports.updateCompany = async (req, res, next) => {
  try {
    const company = await pool.query('SELECT owner_id FROM companies WHERE id = $1', [req.params.id]);
    if (!company.rows[0]) return res.status(404).json({ success: false, message: 'Company not found.' });
    if (company.rows[0].owner_id !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Not authorized.' });

    const { name, description, website, email, phone, location, country, industry, size, founded, linkedin, twitter, github } = req.body;
    const result = await pool.query(
      `UPDATE companies SET name=COALESCE($1,name), description=COALESCE($2,description), website=COALESCE($3,website),
       email=COALESCE($4,email), phone=COALESCE($5,phone), location=COALESCE($6,location), country=COALESCE($7,country),
       industry=COALESCE($8,industry), size=COALESCE($9,size), founded=COALESCE($10,founded),
       linkedin=COALESCE($11,linkedin), twitter=COALESCE($12,twitter), github=COALESCE($13,github), updated_at=NOW()
       WHERE id = $14 RETURNING *`,
      [name, description, website, email, phone, location, country, industry, size, founded, linkedin, twitter, github, req.params.id]
    );
    res.json({ success: true, message: 'Company updated.', company: result.rows[0] });
  } catch (err) { next(err); }
};

exports.getMyCompany = async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM companies WHERE owner_id = $1', [req.user.id]);
    if (!result.rows[0]) return res.status(404).json({ success: false, message: 'No company profile found.' });
    res.json({ success: true, company: result.rows[0] });
  } catch (err) { next(err); }
};
