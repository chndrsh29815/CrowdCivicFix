const express = require('express');
const db = require('../database/db');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');
const { formatPaiseToRupees } = require('../utils/helpers');

const router = express.Router();

// Admin verification dashboard - Pending jobs for manual review
router.get('/verification-queue', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT j.*, u.name as leader_name, u.phone_number as leader_phone,
              (SELECT COUNT(*) FROM contributors WHERE job_id = j.id) as contributor_count,
              (SELECT COUNT(*) FROM job_workers WHERE job_id = j.id) as worker_count
       FROM jobs j 
       JOIN users u ON j.leader_id = u.id 
       WHERE j.status IN ('hold', 'completed')
       ORDER BY j.updated_at ASC
       LIMIT 30`
    );

    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get detailed job info for verification
router.get('/job/:job_id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const jobResult = await db.query('SELECT * FROM jobs WHERE id = $1', [req.params.job_id]);
    
    if (jobResult.rows.length === 0) {
      return res.status(404).json({ error: 'Job not found' });
    }

    const job = jobResult.rows[0];

    // Get all contributors
    const contributorsResult = await db.query(
      `SELECT u.id, u.name, u.phone_number, c.amount, c.status, c.created_at, c.device_id, c.ip_address
       FROM contributors c 
       JOIN users u ON c.user_id = u.id 
       WHERE c.job_id = $1 
       ORDER BY c.created_at DESC`,
      [req.params.job_id]
    );

    // Get all workers
    const workersResult = await db.query(
      `SELECT u.id, u.name, u.phone_number, jw.status, jw.payout_amount, jw.is_verified, 
              jw.photo_before, jw.photo_after, jw.photo_timestamp, jw.photo_geo_lat, jw.photo_geo_lon
       FROM job_workers jw 
       JOIN users u ON jw.worker_id = u.id 
       WHERE jw.job_id = $1`,
      [req.params.job_id]
    );

    // Get disposal proofs
    const disposalResult = await db.query(
      `SELECT dp.*, u.name as worker_name
       FROM disposal_proofs dp 
       JOIN users u ON dp.worker_id = u.id 
       WHERE dp.job_id = $1 
       ORDER BY dp.created_at DESC`,
      [req.params.job_id]
    );

    // Get disputes
    const disputesResult = await db.query(
      `SELECT d.*, u.name as raised_by_name
       FROM disputes d 
       JOIN users u ON d.raised_by_id = u.id 
       WHERE d.job_id = $1`,
      [req.params.job_id]
    );

    res.json({
      job,
      contributors: contributorsResult.rows,
      workers: workersResult.rows,
      disposal_proofs: disposalResult.rows,
      disputes: disputesResult.rows
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Manual job release verification (Admin approves)
router.post('/verify-release/:job_id', authMiddleware, adminMiddleware, async (req, res) => {
  const { approved, notes } = req.body;

  try {
    const jobResult = await db.query('SELECT * FROM jobs WHERE id = $1', [req.params.job_id]);
    
    if (jobResult.rows.length === 0) {
      return res.status(404).json({ error: 'Job not found' });
    }

    const job = jobResult.rows[0];

    if (approved) {
      // Release all worker payments
      const workersResult = await db.query(
        'SELECT * FROM job_workers WHERE job_id = $1 AND status = \'completed\'',
        [req.params.job_id]
      );

      for (const worker of workersResult.rows) {
        // Create payment record
        await db.query(
          `INSERT INTO payments (job_id, worker_id, amount, payment_type, status) 
           VALUES ($1, $2, $3, 'worker_payout', 'completed') 
           ON CONFLICT DO NOTHING`,
          [req.params.job_id, worker.worker_id, worker.payout_amount]
        );

        // Mark worker as verified
        await db.query(
          'UPDATE job_workers SET is_verified = true WHERE id = $1',
          [worker.id]
        );
      }

      // Update job status
      await db.query(
        'UPDATE jobs SET status = \'completed\', hold_until = NULL WHERE id = $1',
        [req.params.job_id]
      );

      // Log compliance
      await db.query(
        `INSERT INTO compliance_logs (job_id, user_id, action, details) 
         VALUES ($1, $2, 'ADMIN_RELEASE_APPROVED', $3)`,
        [req.params.job_id, req.user.id, JSON.stringify({ notes })]
      );
    } else {
      // Reject and flag for investigation
      await db.query(
        `INSERT INTO disputes (job_id, raised_by_id, reason, status, admin_notes) 
         VALUES ($1, $2, 'Admin rejection', 'open', $3)`,
        [req.params.job_id, req.user.id, notes]
      );

      // Log compliance
      await db.query(
        `INSERT INTO compliance_logs (job_id, user_id, action, details) 
         VALUES ($1, $2, 'ADMIN_RELEASE_REJECTED', $3)`,
        [req.params.job_id, req.user.id, JSON.stringify({ notes })]
      );
    }

    res.json({
      message: approved ? 'Payment released' : 'Job marked for investigation',
      job_id: req.params.job_id
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Mark disposal proof as verified
router.post('/verify-disposal/:disposal_id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const result = await db.query(
      `UPDATE disposal_proofs SET is_verified = true 
       WHERE id = $1 RETURNING *`,
      [req.params.disposal_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Disposal proof not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Handle dispute - Admin decision
router.post('/dispute/:dispute_id/resolve', authMiddleware, adminMiddleware, async (req, res) => {
  const { resolution, notes } = req.body;

  try {
    const result = await db.query(
      `UPDATE disputes SET status = 'resolved', admin_notes = $1, resolved_at = NOW() 
       WHERE id = $2 RETURNING *`,
      [notes, req.params.dispute_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Dispute not found' });
    }

    await db.query(
      `INSERT INTO compliance_logs (job_id, user_id, action, details) 
       VALUES ($1, $2, 'DISPUTE_RESOLVED', $3)`,
      [result.rows[0].job_id, req.user.id, JSON.stringify({ resolution, notes })]
    );

    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get compliance logs for audit
router.get('/logs/:job_id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT cl.*, u.name as admin_name
       FROM compliance_logs cl 
       LEFT JOIN users u ON cl.user_id = u.id 
       WHERE cl.job_id = $1 
       ORDER BY cl.created_at DESC`,
      [req.params.job_id]
    );

    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get fraud alerts
router.get('/fraud-alerts', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    // Find same-device multiple contributions
    const result = await db.query(
      `SELECT device_id, COUNT(*) as count, ARRAY_AGG(DISTINCT job_id) as job_ids
       FROM contributors 
       WHERE created_at > NOW() - INTERVAL '7 days'
       GROUP BY device_id
       HAVING COUNT(*) > 2`
    );

    res.json({
      alerts: result.rows,
      description: 'Multiple contributions from same device in last 7 days'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
