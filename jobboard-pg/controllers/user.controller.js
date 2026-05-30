const { pool } = require('../config/db');

exports.getProfile = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT u.*, c.name as company_name, c.logo as company_logo FROM users u
       LEFT JOIN companies c ON u.company_id = c.id WHERE u.id = $1`,
      [req.user.id]
    );
    const { password, ...user } = result.rows[0];
    res.json({ success: true, user });
  } catch (err) { next(err); }
};

exports.updateProfile = async (req, res, next) => {
  try {
    const { name, bio, skills, location, phone, linkedin, github, website, experience } = req.body;
    const result = await pool.query(
      `UPDATE users SET name=COALESCE($1,name), bio=COALESCE($2,bio), skills=COALESCE($3,skills),
       location=COALESCE($4,location), phone=COALESCE($5,phone), linkedin=COALESCE($6,linkedin),
       github=COALESCE($7,github), website=COALESCE($8,website), experience=COALESCE($9,experience), updated_at=NOW()
       WHERE id = $10 RETURNING id, name, email, role, avatar, bio, skills, location, phone, linkedin, github, website, experience`,
      [name, bio, skills, location, phone, linkedin, github, website, experience, req.user.id]
    );
    res.json({ success: true, message: 'Profile updated.', user: result.rows[0] });
  } catch (err) { next(err); }
};

exports.deleteAccount = async (req, res, next) => {
  try {
    await pool.query('UPDATE users SET is_active = false WHERE id = $1', [req.user.id]);
    res.json({ success: true, message: 'Account deactivated.' });
  } catch (err) { next(err); }
};
