const express = require('express');
const db = require('../database/db');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');
const { formatPaiseToRupees } = require('../utils/helpers');

const router = express.Router();

// Initiate payment to worker
router.post('/payout', authMiddleware, async (req, res) => {
  const { job_id } = req.body;

  try {
    // Get worker's job assignment
    const workerResult = await db.query(
      'SELECT * FROM job_workers WHERE job_id = $1 AND worker_id = $2 AND status = \'completed\'',
      [job_id, req.user.id]
    );

    if (workerResult.rows.length === 0) {
      return res.status(404).json({ error: 'No completed work found for this job' });
    }

    const worker = workerResult.rows[0];

    // Check if payment already processed
    const existingPayment = await db.query(
      'SELECT * FROM payments WHERE job_id = $1 AND worker_id = $2 AND status != \'failed\'',
      [job_id, req.user.id]
    );

    if (existingPayment.rows.length > 0) {
      return res.status(400).json({ error: 'Payment already processed for this job' });
    }

    // Create payment record
    const paymentResult = await db.query(
      `INSERT INTO payments (job_id, worker_id, amount, payment_type, upi_id, status) 
       VALUES ($1, $2, $3, 'worker_payout', $4, 'pending') 
       RETURNING *`,
      [job_id, req.user.id, worker.payout_amount, req.user.upi_id]
    );

    res.status(201).json({
      payment: paymentResult.rows[0],
      amount: formatPaiseToRupees(worker.payout_amount)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get payment status
router.get('/:payment_id', authMiddleware, async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM payments WHERE id = $1', [req.params.payment_id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Payment not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user's payment history
router.get('/history/mine', authMiddleware, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT p.*, j.title 
       FROM payments p 
       JOIN jobs j ON p.job_id = j.id 
       WHERE p.worker_id = $1 OR p.job_id IN (SELECT id FROM jobs WHERE leader_id = $1)
       ORDER BY p.initiated_at DESC
       LIMIT 50`,
      [req.user.id]
    );

    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Process refund for job (automatic proportional refund if not all funds used)
router.post('/:job_id/refund', authMiddleware, async (req, res) => {
  try {
    const jobResult = await db.query(
      'SELECT * FROM jobs WHERE id = $1 AND leader_id = $2',
      [req.params.job_id, req.user.id]
    );

    if (jobResult.rows.length === 0) {
      return res.status(404).json({ error: 'Job not found or unauthorized' });
    }

    const job = jobResult.rows[0];

    // Calculate refund amount (unused funds)
    const totalPaidOut = await db.query(
      'SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE job_id = $1 AND payment_type = \'worker_payout\' AND status = \'completed\'',
      [req.params.job_id]
    );

    const refundAmount = job.current_amount - (totalPaidOut.rows[0].total || 0);

    if (refundAmount <= 0) {
      return res.status(400).json({ error: 'No funds available for refund' });
    }

    // Get all contributors
    const contributorsResult = await db.query(
      'SELECT * FROM contributors WHERE job_id = $1 AND status = \'completed\'',
      [req.params.job_id]
    );

    const totalContributed = contributorsResult.rows.reduce((sum, c) => sum + c.amount, 0);

    // Create proportional refunds
    for (const contributor of contributorsResult.rows) {
      const refundProportion = (contributor.amount / totalContributed) * refundAmount;

      await db.query(
        `INSERT INTO payments (job_id, user_id, amount, payment_type, status) 
         VALUES ($1, $2, $3, 'refund', 'pending')`,
        [req.params.job_id, contributor.user_id, Math.ceil(refundProportion)]
      );

      await db.query(
        `UPDATE contributors SET status = 'refunded' WHERE id = $1`,
        [contributor.id]
      );
    }

    res.json({
      message: 'Refund initiated for all contributors',
      refund_amount: formatPaiseToRupees(refundAmount)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
