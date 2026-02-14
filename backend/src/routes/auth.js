const express = require('express');
const bcryptjs = require('bcryptjs');
const db = require('../database/db');
const { generateToken } = require('../utils/helpers');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Register/Login (phone-based OTP signup)
router.post('/register', async (req, res) => {
  const { phone_number, name, role, city } = req.body;

  if (!phone_number || !name || !city) {
    return res.status(400).json({ error: 'Phone, name, and city required' });
  }

  try {
    // Check if user exists
    let user = await db.query('SELECT * FROM users WHERE phone_number = $1', [phone_number]);

    if (user.rows.length === 0) {
      // Create new user
      const result = await db.query(
        `INSERT INTO users (phone_number, name, role, city) 
         VALUES ($1, $2, $3, $4) 
         RETURNING id, phone_number, name, role, city`,
        [phone_number, name, role || 'worker', city]
      );
      user = result;
    }

    const token = generateToken(user.rows[0]);
    res.json({
      token,
      user: user.rows[0],
      message: 'Login successful'
    });
  } catch (error) {
    console.error('Auth error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get current user
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM users WHERE id = $1', [req.user.id]);
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update user profile
router.put('/profile', authMiddleware, async (req, res) => {
  const { name, upi_id, bank_account, kyc_id_type, kyc_id_number } = req.body;

  try {
    const result = await db.query(
      `UPDATE users SET name = COALESCE($1, name), 
                        upi_id = COALESCE($2, upi_id),
                        bank_account = COALESCE($3, bank_account),
                        kyc_id_type = COALESCE($4, kyc_id_type),
                        kyc_id_number = COALESCE($5, kyc_id_number),
                        updated_at = NOW()
       WHERE id = $6 RETURNING *`,
      [name, upi_id, bank_account, kyc_id_type, kyc_id_number, req.user.id]
    );
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
