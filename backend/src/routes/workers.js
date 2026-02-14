const express = require('express');
const db = require('../database/db');
const { authMiddleware } = require('../middleware/auth');
const { workerLimits } = require('../utils/fraud');
const { formatRupeesToPaise, formatPaiseToRupees } = require('../utils/helpers');

const router = express.Router();

// Get worker profile
router.get('/profile', authMiddleware, async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM users WHERE id = $1', [req.user.id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Worker not found' });
    }

    const worker = result.rows[0];

    // Get total earnings this month
    const earningsResult = await db.query(
      `SELECT SUM(amount) as total FROM payments 
       WHERE worker_id = $1 AND payment_type = 'worker_payout'
       AND date_trunc('month', initiated_at) = date_trunc('month', NOW())`,
      [req.user.id]
    );

    const monthlyEarnings = earningsResult.rows[0].total || 0;
    const remaining = workerLimits.MAX_MONTHLY_PAYOUT - monthlyEarnings;

    res.json({
      ...worker,
      monthly_earnings: formatPaiseToRupees(monthlyEarnings),
      remaining_capacity: formatPaiseToRupees(remaining)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Apply to job as worker
router.post('/:job_id/apply', authMiddleware, async (req, res) => {
  try {
    const jobResult = await db.query('SELECT * FROM jobs WHERE id = $1', [req.params.job_id]);
    
    if (jobResult.rows.length === 0) {
      return res.status(404).json({ error: 'Job not found' });
    }

    const job = jobResult.rows[0];

    // Check worker limit per job
    const workerCountResult = await db.query(
      'SELECT COUNT(*) as count FROM job_workers WHERE job_id = $1',
      [req.params.job_id]
    );

    if (workerCountResult.rows[0].count >= workerLimits.MAX_WORKERS_PER_JOB) {
      return res.status(400).json({ error: 'Job has reached worker capacity' });
    }

    // Check monthly payout limit
    const canPayout = await workerLimits.checkMonthlyLimit(db, req.user.id);
    if (!canPayout) {
      return res.status(403).json({ error: 'Monthly payout limit reached' });
    }

    // Check if already applied
    const existingApplication = await db.query(
      'SELECT * FROM job_workers WHERE job_id = $1 AND worker_id = $2',
      [req.params.job_id, req.user.id]
    );

    if (existingApplication.rows.length > 0) {
      return res.status(400).json({ error: 'Already applied to this job' });
    }

    // Calculate equal payout per worker
    const payoutPerWorker = Math.floor(job.current_amount / (job.estimated_workers || 5));

    const result = await db.query(
      `INSERT INTO job_workers (job_id, worker_id, payout_amount) 
       VALUES ($1, $2, $3) 
       RETURNING *`,
      [req.params.job_id, req.user.id, payoutPerWorker]
    );

    res.status(201).json({
      application: result.rows[0],
      payout: formatPaiseToRupees(payoutPerWorker)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Upload work photos
router.post('/:job_id/upload-photos', authMiddleware, async (req, res) => {
  const { photo_before, photo_after, latitude, longitude } = req.body;

  try {
    // Check if worker is assigned to this job
    const workerResult = await db.query(
      'SELECT * FROM job_workers WHERE job_id = $1 AND worker_id = $2',
      [req.params.job_id, req.user.id]
    );

    if (workerResult.rows.length === 0) {
      return res.status(404).json({ error: 'Worker not assigned to this job' });
    }

    const result = await db.query(
      `UPDATE job_workers SET photo_before = $1, photo_after = $2, 
                              photo_geo_lat = $3, photo_geo_lon = $4,
                              photo_timestamp = NOW(),
                              status = 'completed'
       WHERE job_id = $5 AND worker_id = $6 RETURNING *`,
      [photo_before, photo_after, latitude, longitude, req.params.job_id, req.user.id]
    );

    res.json({
      worker: result.rows[0],
      message: 'Photos uploaded successfully'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
