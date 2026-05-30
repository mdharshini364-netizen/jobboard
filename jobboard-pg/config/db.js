const { Pool } = require('pg');
const logger = require('../utils/logger');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: false,
});

pool.on('connect', () => {
  logger.info('PostgreSQL connected successfully');
});

pool.on('error', (err) => {
  logger.error(`PostgreSQL error: ${err.message}`);
});

const connectDB = async () => {
  try {
    const client = await pool.connect();
    logger.info('PostgreSQL connection established');
    client.release();
  } catch (err) {
    logger.error(`PostgreSQL connection failed: ${err.message}`);
    process.exit(1);
  }
};

module.exports = { pool, connectDB };