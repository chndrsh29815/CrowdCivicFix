const crypto = require('crypto');
const geolib = require('geolib');

// Fraud detection utilities
const fraudDetection = {
  // Check if multiple transactions from same device
  detectSameDeviceMultipleTransactions: async (pool, deviceId, jobId) => {
    const result = await pool.query(
      `SELECT COUNT(*) as count FROM contributors 
       WHERE device_id = $1 AND job_id = $2 AND created_at > NOW() - INTERVAL '24 hours'`,
      [deviceId, jobId]
    );
    return result.rows[0].count > 1;
  },

  // Check if location is suspicious (too far from job location)
  validateLocation: (jobLat, jobLon, userLat, userLon, maxDistance = 2000) => {
    // maxDistance in meters
    if (!jobLat || !jobLon || !userLat || !userLon) return true;
    
    const distance = geolib.getDistance(
      { latitude: jobLat, longitude: jobLon },
      { latitude: userLat, longitude: userLon }
    );
    return distance <= maxDistance;
  },

  // Check minimum contributors requirement
  checkMinimumContributors: async (pool, jobId, minCount = 3) => {
    const result = await pool.query(
      `SELECT COUNT(*) as count FROM contributors WHERE job_id = $1`,
      [jobId]
    );
    return result.rows[0].count >= minCount;
  },

  // Detect rapid succession transactions (bot activity)
  detectRapidTransactions: async (pool, userId, timeWindow = 60) => {
    const result = await pool.query(
      `SELECT COUNT(*) as count FROM contributors 
       WHERE user_id = $1 AND created_at > NOW() - INTERVAL '${timeWindow} seconds'`,
      [userId]
    );
    return result.rows[0].count > 2; // More than 2 in short time is suspicious
  }
};

// Photo validation utilities
const photoValidation = {
  generateGeoTag: (latitude, longitude, timestamp = new Date()) => {
    return {
      lat: latitude,
      lon: longitude,
      timestamp: timestamp.toISOString()
    };
  },

  validateTimestamp: (uploadTime, jobCreatedTime) => {
    const maxDays = 30; // Can upload photos within 30 days of job creation
    const diff = (uploadTime - jobCreatedTime) / (1000 * 60 * 60 * 24);
    return diff >= 0 && diff <= maxDays;
  }
};

// Worker payout limits
const workerLimits = {
  MAX_MONTHLY_PAYOUT: 50000 * 100, // ₹50,000 in paise
  MAX_WORKERS_PER_JOB: 20,
  MIN_JOB_AMOUNT: 100, // ₹1 in paise

  checkMonthlyLimit: async (pool, workerId) => {
    const result = await pool.query(
      `SELECT SUM(amount) as total FROM payments 
       WHERE worker_id = $1 AND payment_type = 'worker_payout'
       AND date_trunc('month', initiated_at) = date_trunc('month', NOW())`,
      [workerId]
    );
    const total = result.rows[0].total || 0;
    return total < workerLimits.MAX_MONTHLY_PAYOUT;
  }
};

module.exports = {
  fraudDetection,
  photoValidation,
  workerLimits
};
