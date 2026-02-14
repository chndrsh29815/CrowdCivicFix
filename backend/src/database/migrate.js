const pool = require('./db');

const migration = `
-- Users table (Leaders, Workers, Admins)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_number VARCHAR(20) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE,
  name VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'worker', -- worker, leader, admin
  city VARCHAR(100) NOT NULL,
  kyc_verified BOOLEAN DEFAULT FALSE,
  kyc_id_type VARCHAR(50), -- aadhar, pan, etc
  kyc_id_number VARCHAR(100),
  upi_id VARCHAR(100),
  bank_account VARCHAR(100),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Jobs table
CREATE TABLE IF NOT EXISTS jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  leader_id UUID NOT NULL REFERENCES users(id),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  city VARCHAR(100) NOT NULL,
  location_lat DECIMAL(10, 7),
  location_lon DECIMAL(10, 7),
  target_amount INTEGER NOT NULL, -- in paise (₹ * 100)
  current_amount INTEGER DEFAULT 0,
  estimated_workers INTEGER DEFAULT 5,
  status VARCHAR(50) DEFAULT 'open', -- open, in_progress, hold, completed, disputed, cancelled
  job_category VARCHAR(100), -- cleaning, repair, disposal, etc
  image_before TEXT,
  image_after TEXT,
  proof_of_disposal TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  hold_until TIMESTAMP -- 24-hour hold before auto-release
);

-- Contributors table (people funding the job)
CREATE TABLE IF NOT EXISTS contributors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES jobs(id),
  user_id UUID NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL, -- in paise
  status VARCHAR(50) DEFAULT 'pending', -- pending, refunded, completed
  transaction_id VARCHAR(255),
  ip_address VARCHAR(50),
  device_id VARCHAR(255), -- for fraud detection
  geo_lat DECIMAL(10, 7),
  geo_lon DECIMAL(10, 7),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(job_id, user_id)
);

-- Workers table (actual work performers)
CREATE TABLE IF NOT EXISTS job_workers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES jobs(id),
  worker_id UUID NOT NULL REFERENCES users(id),
  status VARCHAR(50) DEFAULT 'assigned', -- assigned, completed, verified
  photo_before TEXT,
  photo_after TEXT,
  photo_timestamp TIMESTAMP,
  photo_geo_lat DECIMAL(10, 7),
  photo_geo_lon DECIMAL(10, 7),
  payout_amount INTEGER, -- in paise
  is_verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(job_id, worker_id)
);

-- Disposal proof table
CREATE TABLE IF NOT EXISTS disposal_proofs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES jobs(id),
  worker_id UUID NOT NULL REFERENCES users(id),
  proof_image TEXT NOT NULL, -- URL to image
  proof_timestamp TIMESTAMP NOT NULL,
  geo_lat DECIMAL(10, 7),
  geo_lon DECIMAL(10, 7),
  is_verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Payments table
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES jobs(id),
  worker_id UUID REFERENCES users(id),
  amount INTEGER NOT NULL, -- in paise
  payment_type VARCHAR(50), -- worker_payout, refund, platform_fee
  status VARCHAR(50) DEFAULT 'pending', -- pending, processing, completed, failed
  upi_id VARCHAR(100),
  transaction_id VARCHAR(255),
  initiated_at TIMESTAMP DEFAULT NOW(),
  completed_at TIMESTAMP,
  error_message TEXT
);

-- Disputes table
CREATE TABLE IF NOT EXISTS disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES jobs(id),
  raised_by_id UUID NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,
  status VARCHAR(50) DEFAULT 'open', -- open, resolved, closed
  admin_notes TEXT,
  resolved_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Admin verification queue
CREATE TABLE IF NOT EXISTS admin_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES jobs(id),
  verification_type VARCHAR(50), -- job_completion, disposal_proof, release_approval
  status VARCHAR(50) DEFAULT 'pending', -- pending, approved, rejected
  notes TEXT,
  verified_at TIMESTAMP,
  verified_by_id UUID REFERENCES users(id)
);

-- Compliance logs
CREATE TABLE IF NOT EXISTS compliance_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID REFERENCES jobs(id),
  user_id UUID REFERENCES users(id),
  action VARCHAR(255),
  details JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_jobs_leader_id ON jobs(leader_id);
CREATE INDEX IF NOT EXISTS idx_jobs_city ON jobs(city);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
CREATE INDEX IF NOT EXISTS idx_contributors_job_id ON contributors(job_id);
CREATE INDEX IF NOT EXISTS idx_contributors_user_id ON contributors(user_id);
CREATE INDEX IF NOT EXISTS idx_workers_job_id ON job_workers(job_id);
CREATE INDEX IF NOT EXISTS idx_workers_worker_id ON job_workers(worker_id);
CREATE INDEX IF NOT EXISTS idx_users_city ON users(city);
CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone_number);
CREATE INDEX IF NOT EXISTS idx_payments_job_id ON payments(job_id);
CREATE INDEX IF NOT EXISTS idx_disputes_job_id ON disputes(job_id);
`;

async function runMigration() {
  try {
    await pool.query(migration);
    console.log('✅ Database migration completed successfully');
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runMigration();
