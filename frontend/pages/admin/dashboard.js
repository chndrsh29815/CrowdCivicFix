import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../../lib/useAuth';
import { adminAPI } from '../../lib/api';
import toast from 'react-hot-toast';

export default function AdminDashboard() {
  const router = useRouter();
  const { user, isAuthenticated, isAdmin } = useAuth();

  const [verificationQueue, setVerificationQueue] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [jobDetails, setJobDetails] = useState(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [fraudAlerts, setFraudAlerts] = useState([]);

  useEffect(() => {
    if (!isAuthenticated || !isAdmin) {
      router.push('/login');
    } else {
      fetchVerificationQueue();
      fetchFraudAlerts();
    }
  }, [isAuthenticated, isAdmin]);

  const fetchVerificationQueue = async () => {
    try {
      const response = await adminAPI.getVerificationQueue();
      setVerificationQueue(response.data);
    } catch (error) {
      toast.error('Failed to fetch queue');
    } finally {
      setLoading(false);
    }
  };

  const fetchFraudAlerts = async () => {
    try {
      const response = await adminAPI.getFraudAlerts();
      setFraudAlerts(response.data.alerts || []);
    } catch (error) {
      console.error('Failed to fetch fraud alerts');
    }
  };

  const handleSelectJob = async (jobId) => {
    try {
      const response = await adminAPI.getJobDetails(jobId);
      setSelectedJob(jobId);
      setJobDetails(response.data);
      setAdminNotes('');
    } catch (error) {
      toast.error('Failed to load job details');
    }
  };

  const handleReleasePayment = async (approved) => {
    try {
      await adminAPI.verifyRelease(selectedJob, {
        approved,
        notes: adminNotes,
      });
      toast.success(approved ? 'Payment released!' : 'Job flagged for investigation');
      await fetchVerificationQueue();
      setSelectedJob(null);
      setJobDetails(null);
    } catch (error) {
      toast.error('Failed to process approval');
    }
  };

  if (!isAuthenticated || !isAdmin) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow">
        <div className="container py-4">
          <h1 className="text-2xl font-bold">Admin Dashboard</h1>
          <p className="text-gray-600">Manual verification queue</p>
        </div>
      </header>

      <main className="container py-8">
        {/* Fraud Alerts */}
        {fraudAlerts.length > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <h3 className="font-bold text-red-900 mb-2">🚨 Fraud Alerts</h3>
            <p className="text-sm text-red-800 mb-3">
              {fraudAlerts.length} device(s) with suspicious multiple contributions detected
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Queue List */}
          <div>
            <h2 className="text-xl font-bold mb-4">Verification Queue ({verificationQueue.length})</h2>
            <div className="space-y-2">
              {loading ? (
                <div className="text-center py-4 text-gray-500">Loading...</div>
              ) : verificationQueue.length === 0 ? (
                <div className="card text-center text-gray-500">All caught up! ✅</div>
              ) : (
                verificationQueue.map((job) => (
                  <button
                    key={job.id}
                    onClick={() => handleSelectJob(job.id)}
                    className={`card text-left w-full hover:shadow-lg transition ${
                      selectedJob === job.id ? 'ring-2 ring-blue-500' : ''
                    }`}
                  >
                    <p className="font-bold">{job.title}</p>
                    <p className="text-xs text-gray-600 mt-1">{job.leader_name}</p>
                    <div className="flex gap-2 mt-2">
                      <span className="badge badge-success text-xs">
                        {job.contributor_count} funders
                      </span>
                      <span className="badge badge-warning text-xs">
                        {job.worker_count} workers
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Job Details */}
          <div className="lg:col-span-2">
            {selectedJob && jobDetails ? (
              <div>
                <div className="card mb-6">
                  <h2 className="text-2xl font-bold mb-4">{jobDetails.job.title}</h2>

                  {/* Contributor List */}
                  <div className="mb-6">
                    <h3 className="font-bold mb-2">Contributors ({jobDetails.contributors.length})</h3>
                    <div className="bg-gray-50 rounded-lg p-3 max-h-48 overflow-y-auto">
                      {jobDetails.contributors.map((c, idx) => (
                        <div key={idx} className="flex justify-between text-sm py-1 border-b">
                          <span>{c.name}</span>
                          <span className="font-semibold">₹{(c.amount / 100).toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Workers List */}
                  <div className="mb-6">
                    <h3 className="font-bold mb-2">Workers ({jobDetails.workers.length})</h3>
                    <div className="space-y-2">
                      {jobDetails.workers.map((w, idx) => (
                        <div key={idx} className="bg-gray-50 p-3 rounded-lg">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-medium">{w.name}</p>
                              {w.photo_before && w.photo_after && (
                                <p className="text-xs text-green-600">✓ Photos submitted</p>
                              )}
                            </div>
                            <div className="text-right">
                              <p className="font-bold">₹{(w.payout_amount / 100).toFixed(2)}</p>
                              <p className="text-xs text-gray-600">{w.status}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Before/After Photos */}
                  <div className="grid grid-cols-2 gap-4 mb-6">
                    {jobDetails.workers[0]?.photo_before && (
                      <div>
                        <p className="font-semibold text-sm mb-2">Before</p>
                        <img
                          src={jobDetails.workers[0].photo_before}
                          alt="Before"
                          className="w-full h-32 object-cover rounded-lg"
                        />
                      </div>
                    )}
                    {jobDetails.workers[0]?.photo_after && (
                      <div>
                        <p className="font-semibold text-sm mb-2">After</p>
                        <img
                          src={jobDetails.workers[0].photo_after}
                          alt="After"
                          className="w-full h-32 object-cover rounded-lg"
                        />
                      </div>
                    )}
                  </div>

                  {/* Disputes */}
                  {jobDetails.disputes?.length > 0 && (
                    <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-lg mb-6">
                      <h3 className="font-bold text-yellow-900 mb-2">⚠️ Disputes ({jobDetails.disputes.length})</h3>
                      {jobDetails.disputes.map((d, idx) => (
                        <p key={idx} className="text-sm text-yellow-800 mb-1">
                          • {d.reason} ({d.raised_by_name})
                        </p>
                      ))}
                    </div>
                  )}
                </div>

                {/* Approval Controls */}
                <div className="card">
                  <h3 className="font-bold mb-4">Release Decision</h3>
                  <div className="mb-4">
                    <label className="block text-sm font-medium mb-2">Admin Notes</label>
                    <textarea
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Document your verification process here..."
                      rows="4"
                      className="form-input"
                    />
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={() => handleReleasePayment(true)}
                      className="btn btn-primary flex-1"
                    >
                      ✓ Approve & Release
                    </button>
                    <button
                      onClick={() => handleReleasePayment(false)}
                      className="btn btn-danger flex-1"
                    >
                      ✗ Flag for Investigation
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="card text-center text-gray-500 py-12">
                Select a job to review details
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
