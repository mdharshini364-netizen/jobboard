require('dotenv').config();
const { pool } = require('../config/db');

const migrate = async () => {
  const client = await pool.connect();
  try {
    console.log('Running migrations...');

    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(80) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(20) DEFAULT 'candidate' CHECK (role IN ('candidate','employer','admin')),
        avatar TEXT,
        resume TEXT,
        resume_name TEXT,
        bio TEXT,
        skills TEXT[],
        location VARCHAR(255),
        phone VARCHAR(50),
        linkedin VARCHAR(255),
        github VARCHAR(255),
        website VARCHAR(255),
        experience VARCHAR(20) CHECK (experience IN ('entry','mid','senior','lead','executive')),
        is_active BOOLEAN DEFAULT true,
        is_email_verified BOOLEAN DEFAULT false,
        email_verify_token TEXT,
        password_reset_token TEXT,
        password_reset_expires TIMESTAMPTZ,
        last_login TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS companies (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(100) NOT NULL,
        slug VARCHAR(255) UNIQUE,
        description TEXT,
        logo TEXT,
        website VARCHAR(255),
        email VARCHAR(255),
        phone VARCHAR(50),
        location VARCHAR(255),
        country VARCHAR(100),
        industry VARCHAR(50) CHECK (industry IN ('technology','finance','healthcare','education','retail','manufacturing','media','government','non-profit','other')),
        size VARCHAR(20) CHECK (size IN ('1-10','11-50','51-200','201-500','501-1000','1000+')),
        founded INTEGER,
        linkedin VARCHAR(255),
        twitter VARCHAR(255),
        github VARCHAR(255),
        owner_id UUID REFERENCES users(id) ON DELETE CASCADE,
        is_verified BOOLEAN DEFAULT false,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    await client.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES companies(id);
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS jobs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        title VARCHAR(120) NOT NULL,
        slug VARCHAR(255) UNIQUE,
        description TEXT NOT NULL,
        requirements TEXT,
        benefits TEXT,
        company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
        employer_id UUID REFERENCES users(id) ON DELETE CASCADE,
        location VARCHAR(255),
        is_remote BOOLEAN DEFAULT false,
        type VARCHAR(20) NOT NULL CHECK (type IN ('full-time','part-time','contract','freelance','internship','remote')),
        category VARCHAR(30) NOT NULL CHECK (category IN ('engineering','design','marketing','sales','finance','operations','product','data','hr','customer-support','legal','other')),
        experience VARCHAR(20) CHECK (experience IN ('entry','mid','senior','lead','executive')),
        skills TEXT[],
        salary_min INTEGER,
        salary_max INTEGER,
        salary_currency VARCHAR(3) DEFAULT 'USD',
        salary_period VARCHAR(10) DEFAULT 'yearly',
        application_deadline TIMESTAMPTZ,
        application_count INTEGER DEFAULT 0,
        status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('draft','active','closed','archived')),
        is_featured BOOLEAN DEFAULT false,
        views INTEGER DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS applications (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        job_id UUID REFERENCES jobs(id) ON DELETE CASCADE,
        candidate_id UUID REFERENCES users(id) ON DELETE CASCADE,
        employer_id UUID REFERENCES users(id),
        resume TEXT NOT NULL,
        resume_name TEXT,
        cover_letter TEXT,
        status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending','reviewed','shortlisted','rejected','hired')),
        employer_notes TEXT,
        withdrawn_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(job_id, candidate_id)
      );
    `);

    console.log('✅ All tables created successfully!');
  } catch (err) {
    console.error('Migration failed:', err.message);
  } finally {
    client.release();
    process.exit(0);
  }
};

migrate();
