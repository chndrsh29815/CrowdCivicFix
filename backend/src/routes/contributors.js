const express = require('express');
const db = require('../database/db');

const router = express.Router();

// Get job contributors and funding status
router.get('/:job_id', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT u.id, u.name, u.phone_number, c.amount, c.status, c.created_at
       FROM contributors c 
       JOIN users u ON c.user_id = u.id 
       WHERE c.job_id = $1 
       ORDER BY c.created_at DESC`,
      [req.params.job_id]
    );

    const jobResult = await db.query('SELECT * FROM jobs WHERE id = $1', [req.params.job_id]);
    
    res.json({
      job: jobResult.rows[0],
      contributors: result.rows,
      total_contributors: result.rows.length
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Public ledger view (transparency)
router.get('/ledger/:job_id', async (req, res) => {
  try {
    const jobResult = await db.query('SELECT * FROM jobs WHERE id = $1', [req.params.job_id]);
    
    if (jobResult.rows.length === 0) {
      return res.status(404).json({ error: 'Job not found' });
    }

    // Get funding breakdown
    const fundingResult = await db.query(
      `SELECT c.amount, COUNT(*) as count FROM contributors c 
       WHERE c.job_id = $1 AND c.status = 'completed'
       GROUP BY c.amount ORDER BY c.amount DESC`,
      [req.params.job_id]
    );

    // Get worker payouts
    const payoutResult = await db.query(
      `SELECT u.name, jw.payout_amount, jw.status, jw.is_verified
       FROM job_workers jw 
       JOIN users u ON jw.worker_id = u.id 
       WHERE jw.job_id = $1
       ORDER BY jw.created_at ASC`,
      [req.params.job_id]
    );

    // Get donations count per contributor
    const contributorsResult = await db.query(
      `SELECT COUNT(DISTINCT user_id) as unique_contributors, 
              SUM(amount) as total_funded
       FROM contributors c 
       WHERE c.job_id = $1`,
      [req.params.job_id]
    );

    res.json({
      job: jobResult.rows[0],
      funding_summary: contributorsResult.rows[0],
      funding_breakdown: fundingResult.rows,
      worker_payouts: payoutResult.rows
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
