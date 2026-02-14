const jwt = require('jsonwebtoken');

const generateToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      phone_number: user.phone_number,
      role: user.role,
      city: user.city
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );
};

const hashPhone = (phone) => {
  // Simple hash for privacy
  return phone.slice(-4);
};

const getDeviceId = (req) => {
  // Extract device identifier from request
  const userAgent = req.headers['user-agent'] || '';
  const crypto = require('crypto');
  return crypto.createHash('sha256').update(userAgent + req.ip).digest('hex');
};

const formatPaiseToRupees = (paise) => {
  return (paise / 100).toFixed(2);
};

const formatRupeesToPaise = (rupees) => {
  return Math.round(parseFloat(rupees) * 100);
};

module.exports = {
  generateToken,
  hashPhone,
  getDeviceId,
  formatPaiseToRupees,
  formatRupeesToPaise
};
