const express = require('express');
const db = require('../database/db');
const { authMiddleware, leaderMiddleware } = require('../middleware/auth');
const { fraudDetection, workerLimits } = require('../utils/fraud');
const { getDeviceId, formatRupeesToPaise } = require('../utils/helpers');

const router = express.Router();

// Create a job
router.post('/', authMiddleware, leaderMiddleware, async (req, res) => {
  const { title, description, city, location_lat, location_lon, target_amount, job_category, estimated_workers } = req.body;

  if (!title || !city || !target_amount) {
    return res.status(400).json({ error: 'Title, city, and target amount required' });
  }

  // MVP: Max job amount is ₹10,000
  const maxJobAmount = 1000000; // ₹10,000 in paise
  if (formatRupeesToPaise(target_amount) > maxJobAmount) {
    return res.status(400).json({ error: 'Job amount cannot exceed ₹10,000' });
  }

  try {
    const targetPaise = formatRupeesToPaise(target_amount);
    const result = await db.query(
      `INSERT INTO jobs (leader_id, title, description, city, location_lat, location_lon, target_amount, job_category, estimated_workers) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) 
       RETURNING *`,
      [req.user.id, title, description, city, location_lat, location_lon, targetPaise, job_category, estimated_workers || 5]
    );

    res.status(201).json({
      job: result.rows[0],
      message: 'Job created successfully'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all jobs (with filters)
router.get('/', async (req, res) => {
  const { city, status, leader_id } = req.query;

  try {
    let query = 'SELECT * FROM jobs WHERE 1=1';
    const params = [];

    if (city) {
      query += ` AND city = $${params.length + 1}`;
      params.push(city);
    }
    if (status) {
      query += ` AND status = $${params.length + 1}`;
      params.push(status);
    }
    if (leader_id) {
      query += ` AND leader_id = $${params.length + 1}`;
      params.push(leader_id);
    }

    query += ' ORDER BY created_at DESC LIMIT 50';

    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single job details
router.get('/:id', async (req, res) => {
  try {
    const jobResult = await db.query('SELECT * FROM jobs WHERE id = $1', [req.params.id]);
    
    if (jobResult.rows.length === 0) {
      return res.status(404).json({ error: 'Job not found' });
    }

    const job = jobResult.rows[0];

    // Get contributors
    const contributorsResult = await db.query(
      `SELECT u.id, u.name, u.phone_number, c.amount, c.status, c.created_at 
       FROM contributors c 
       JOIN users u ON c.user_id = u.id 
       WHERE c.job_id = $1 
       ORDER BY c.created_at DESC`,
      [req.params.id]
    );

    // Get workers
    const workersResult = await db.query(
      `SELECT u.id, u.name, u.phone_number, jw.status, jw.payout_amount, jw.is_verified, jw.photo_before, jw.photo_after
       FROM job_workers jw 
       JOIN users u ON jw.worker_id = u.id 
       WHERE jw.job_id = $1`,
      [req.params.id]
    );

    res.json({
      ...job,
      contributors: contributorsResult.rows,
      workers: workersResult.rows
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Contribute to a job (Funding)
router.post('/:id/contribute', authMiddleware, async (req, res) => {
  const { amount } = req.body;

  if (!amount || amount <= 0) {
    return res.status(400).json({ error: 'Valid amount required' });
  }

  try {
    const jobResult = await db.query('SELECT * FROM jobs WHERE id = $1', [req.params.id]);
    if (jobResult.rows.length === 0) {
      return res.status(404).json({ error: 'Job not found' });
    }

    const job = jobResult.rows[0];
    const amountPaise = formatRupeesToPaise(amount);

    // Check if contribution would exceed target
    if (job.current_amount + amountPaise > job.target_amount) {
      return res.status(400).json({ error: 'Contribution would exceed job target' });
    }

    // Fraud checks
    const deviceId = getDeviceId(req);
    const sameDeviceMultiple = await fraudDetection.detectSameDeviceMultipleTransactions(db, deviceId, req.params.id);
    const rapidTransactions = await fraudDetection.detectRapidTransactions(db, req.user.id);

    if (sameDeviceMultiple || rapidTransactions) {
      return res.status(403).json({ error: 'Suspicious activity detected. Please try again later.' });
    }

    // Check if user already contributed
    const existingContribution = await db.query(
      'SELECT * FROM contributors WHERE job_id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    if (existingContribution.rows.length > 0) {
      return res.status(400).json({ error: 'Already contributed to this job' });
    }

    // Create contribution
    const result = await db.query(
      `INSERT INTO contributors (job_id, user_id, amount, device_id, ip_address) 
       VALUES ($1, $2, $3, $4, $5) 
       RETURNING *`,
      [req.params.id, req.user.id, amountPaise, deviceId, req.ip]
    );

    // Update job current amount
    await db.query(
      `UPDATE jobs SET current_amount = current_amount + $1 WHERE id = $2`,
      [amountPaise, req.params.id]
    );

    res.status(201).json({
      contribution: result.rows[0],
      message: 'Contribution recorded'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update job status
router.put('/:id/status', authMiddleware, leaderMiddleware, async (req, res) => {
  const { status } = req.body;
  const validStatuses = ['open', 'in_progress', 'hold', 'completed', 'disputed', 'cancelled'];

  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  try {
    const result = await db.query(
      'UPDATE jobs SET status = $1, updated_at = NOW() WHERE id = $2 AND leader_id = $3 RETURNING *',
      [status, req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Job not found or unauthorized' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
