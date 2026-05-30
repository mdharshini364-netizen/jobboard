const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { generateToken, generateRandomToken, hashToken } = require('../utils/generateToken');
const logger = require('../utils/logger');

exports.register = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;

    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows[0]) return res.status(409).json({ success: false, message: 'Email already registered.' });

    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(password, salt);

    const result = await pool.query(
      `INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, avatar, is_active, created_at`,
      [name, email, hashedPassword, role || 'candidate']
    );

    const user = result.rows[0];
    const token = generateToken(user.id);
    logger.info(`New user registered: ${email} as ${user.role}`);

    res.status(201).json({ success: true, message: 'Account created successfully.', token, user });
  } catch (err) { next(err); }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = result.rows[0];
    if (!user) return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    if (!user.is_active) return res.status(403).json({ success: false, message: 'Account deactivated.' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ success: false, message: 'Invalid email or password.' });

    await pool.query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);

    const token = generateToken(user.id);
    const { password: _, ...userPublic } = user;

    res.json({ success: true, message: 'Logged in successfully.', token, user: userPublic });
  } catch (err) { next(err); }
};

exports.getMe = async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT id, name, email, role, avatar, resume, resume_name, bio, skills, location, phone, linkedin, github, website, experience, company_id, is_active, created_at FROM users WHERE id = $1',
      [req.user.id]
    );
    res.json({ success: true, user: result.rows[0] });
  } catch (err) { next(err); }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const result = await pool.query('SELECT password FROM users WHERE id = $1', [req.user.id]);
    const isMatch = await bcrypt.compare(currentPassword, result.rows[0].password);
    if (!isMatch) return res.status(400).json({ success: false, message: 'Current password is incorrect.' });

    const salt = await bcrypt.genSalt(12);
    const hashed = await bcrypt.hash(newPassword, salt);
    await pool.query('UPDATE users SET password = $1, updated_at = NOW() WHERE id = $2', [hashed, req.user.id]);

    res.json({ success: true, message: 'Password changed successfully.' });
  } catch (err) { next(err); }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const result = await pool.query('SELECT id, name, email FROM users WHERE email = $1', [req.body.email]);
    if (!result.rows[0]) return res.json({ success: true, message: 'If that email is registered, a reset link has been sent.' });

    const rawToken = generateRandomToken();
    const hashed = hashToken(rawToken);
    const expires = new Date(Date.now() + 10 * 60 * 1000);
    await pool.query('UPDATE users SET password_reset_token = $1, password_reset_expires = $2 WHERE id = $3', [hashed, expires, result.rows[0].id]);

    // In production, send email with reset link
    logger.info(`Password reset token generated for ${req.body.email}`);
    res.json({ success: true, message: 'If that email is registered, a reset link has been sent.' });
  } catch (err) { next(err); }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const hashed = hashToken(req.params.token);
    const result = await pool.query(
      'SELECT id FROM users WHERE password_reset_token = $1 AND password_reset_expires > NOW()',
      [hashed]
    );
    if (!result.rows[0]) return res.status(400).json({ success: false, message: 'Invalid or expired reset token.' });

    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(req.body.password, salt);
    await pool.query(
      'UPDATE users SET password = $1, password_reset_token = NULL, password_reset_expires = NULL WHERE id = $2',
      [hashedPassword, result.rows[0].id]
    );

    const token = generateToken(result.rows[0].id);
    res.json({ success: true, message: 'Password reset successfully.', token });
  } catch (err) { next(err); }
};
