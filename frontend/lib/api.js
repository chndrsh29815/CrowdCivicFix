import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

const api = axios.create({
  baseURL: `${API_URL}/api`,
});

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth endpoints
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  getMe: () => api.get('/auth/me'),
  updateProfile: (data) => api.put('/auth/profile', data),
};

// Jobs endpoints
export const jobsAPI = {
  create: (data) => api.post('/jobs', data),
  getAll: (filters) => api.get('/jobs', { params: filters }),
  getById: (id) => api.get(`/jobs/${id}`),
  updateStatus: (id, status) => api.put(`/jobs/${id}/status`, { status }),
  contribute: (jobId, amount) => api.post(`/jobs/${jobId}/contribute`, { amount }),
};

// Workers endpoints
export const workersAPI = {
  getProfile: () => api.get('/workers/profile'),
  applyForJob: (jobId) => api.post(`/workers/${jobId}/apply`),
  uploadPhotos: (jobId, data) => api.post(`/workers/${jobId}/upload-photos`, data),
};

// Contributors endpoints
export const contributorsAPI = {
  getJobContributors: (jobId) => api.get(`/contributors/${jobId}`),
  getLedger: (jobId) => api.get(`/contributors/ledger/${jobId}`),
};

// Payments endpoints
export const paymentsAPI = {
  initiatePayout: (jobId) => api.post('/payments/payout', { job_id: jobId }),
  getStatus: (paymentId) => api.get(`/payments/${paymentId}`),
  getHistory: () => api.get('/payments/history/mine'),
  processRefund: (jobId) => api.post(`/payments/${jobId}/refund`),
};

// Admin endpoints
export const adminAPI = {
  getVerificationQueue: () => api.get('/admin/verification-queue'),
  getJobDetails: (jobId) => api.get(`/admin/job/${jobId}`),
  verifyRelease: (jobId, data) => api.post(`/admin/verify-release/${jobId}`, data),
  verifyDisposal: (disposalId) => api.post(`/admin/verify-disposal/${disposalId}`),
  resolveDispute: (disputeId, data) => api.post(`/admin/dispute/${disputeId}/resolve`, data),
  getLogs: (jobId) => api.get(`/admin/logs/${jobId}`),
  getFraudAlerts: () => api.get('/admin/fraud-alerts'),
};

export default api;
