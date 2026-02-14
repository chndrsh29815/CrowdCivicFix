import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../../lib/useAuth';
import { jobsAPI, workersAPI, contributorsAPI, paymentsAPI } from '../../lib/api';
import toast from 'react-hot-toast';

export default function JobDetail() {
  const router = useRouter();
  const { id: jobId } = router.query;
  const { user, isAuthenticated } = useAuth();

  const [job, setJob] = useState(null);
  const [contributors, setContributors] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [contributionAmount, setContributionAmount] = useState('');
  const [applyingAsWorker, setApplyingAsWorker] = useState(false);

  useEffect(() => {
    if (jobId) {
      fetchJobDetails();
    }
  }, [jobId]);

  const fetchJobDetails = async () => {
    try {
      const [jobRes, ledgerRes] = await Promise.all([
        jobsAPI.getById(jobId),
        contributorsAPI.getLedger(jobId)
      ]);

      setJob(jobRes.data);
      setContributors(ledgerRes.data.contributors || []);
      setWorkers(ledgerRes.data.worker_payouts || []);
    } catch (error) {
      toast.error('Failed to load job details');
    } finally {
      setLoading(false);
    }
  };

  const handleContribute = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }

    try {
      await jobsAPI.contribute(jobId, parseFloat(contributionAmount));
      toast.success('Contribution recorded!');
      setContributionAmount('');
      fetchJobDetails();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Contribution failed');
    }
  };

  const handleApplyAsWorker = async () => {
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }

    setApplyingAsWorker(true);
    try {
      await workersAPI.applyForJob(jobId);
      toast.success('Applied as worker!');
      fetchJobDetails();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Application failed');
    } finally {
      setApplyingAsWorker(false);
    }
  };

  if (loading) return <div className="container py-8 text-center">Loading...</div>;
  if (!job) return <div className="container py-8 text-center">Job not found</div>;

  const fundingPercentage = (job.current_amount / job.target_amount) * 100;
  const isLeader = user?.id === job.leader_id;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container py-8">
        <button onClick={() => router.back()} className="btn btn-secondary mb-4">
          ← Back
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2">
            {/* Job Header */}
            <div className="card mb-6">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h1 className="text-3xl font-bold">{job.title}</h1>
                  <p className="text-gray-600 mt-2">{job.description}</p>
                </div>
                <span className="badge badge-success text-lg px-4 py-2">{job.status}</span>
              </div>

              {/* Funding Progress */}
              <div className="my-6">
                <div className="flex justify-between mb-2">
                  <span className="font-semibold">Funding Progress</span>
                  <span className="text-green-600 font-bold">{fundingPercentage.toFixed(0)}%</span>
                </div>
                <div className="bg-gray-200 rounded-full h-4 overflow-hidden">
                  <div
                    className="bg-green-500 h-full transition-all"
                    style={{ width: `${Math.min(fundingPercentage, 100)}%` }}
                  />
                </div>
                <div className="flex justify-between mt-2 text-sm text-gray-600">
                  <span>₹{(job.current_amount / 100).toFixed(2)} raised</span>
                  <span>Target: ₹{(job.target_amount / 100).toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Comments/Timeline */}
            <div className="card">
              <h2 className="text-xl font-bold mb-4">Project Timeline & Updates</h2>
              <p className="text-gray-600 mb-4">Before/After Images & Disposal Proof will appear here once work is completed.</p>
              
              {job.image_before && (
                <div className="mb-4">
                  <p className="font-semibold mb-2">Before Work</p>
                  <img src={job.image_before} alt="Before" className="w-full h-64 object-cover rounded-lg" />
                </div>
              )}

              {job.image_after && (
                <div className="mb-4">
                  <p className="font-semibold mb-2">After Work</p>
                  <img src={job.image_after} alt="After" className="w-full h-64 object-cover rounded-lg" />
                </div>
              )}

              {job.proof_of_disposal && (
                <div className="mb-4">
                  <p className="font-semibold mb-2">Disposal Proof</p>
                  <img src={job.proof_of_disposal} alt="Proof" className="w-full h-64 object-cover rounded-lg" />
                </div>
              )}
            </div>

            {/* Contributors List */}
            <div className="card mt-6">
              <h2 className="text-xl font-bold mb-4">Contributors ({contributors.length})</h2>
              {contributors.length === 0 ? (
                <p className="text-gray-500 text-center py-4">No contributions yet</p>
              ) : (
                <div className="space-y-2">
                  {contributors.slice(0, 10).map((contributor, idx) => (
                    <div key={idx} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                      <span className="font-medium">{contributor.name}</span>
                      <span className="text-green-600 font-bold">₹{(contributor.amount / 100).toFixed(2)}</span>
                    </div>
                  ))}
                  {contributors.length > 10 && (
                    <p className="text-gray-600 text-sm text-center mt-2">
                      +{contributors.length - 10} more contributors
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Workers Applied */}
            {workers.length > 0 && (
              <div className="card mt-6">
                <h2 className="text-xl font-bold mb-4">Workers ({workers.length})</h2>
                <div className="space-y-2">
                  {workers.map((worker, idx) => (
                    <div key={idx} className="p-3 bg-gray-50 rounded-lg">
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="font-medium">{worker.worker_name}</p>
                          <p className="text-sm text-gray-600">{worker.status}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold">₹{(worker.payout_amount / 100).toFixed(2)}</p>
                          {worker.is_verified && <p className="badge badge-success text-xs">Verified</p>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar: Actions */}
          <div>
            {/* Contribute Section */}
            {job.status === 'open' && (
              <div className="card mb-6">
                <h3 className="text-lg font-bold mb-4">Fund This Project</h3>
                <form onSubmit={handleContribute} className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium mb-2">Amount (₹)</label>
                    <input
                      type="number"
                      min="10"
                      max={((job.target_amount - job.current_amount) / 100).toFixed(2)}
                      step="10"
                      value={contributionAmount}
                      onChange={(e) => setContributionAmount(e.target.value)}
                      placeholder="Enter amount"
                      required
                      className="form-input"
                    />
                  </div>
                  <button type="submit" className="btn btn-primary w-full">
                    Contribute → 
                  </button>
                </form>
                <p className="text-xs text-gray-500 mt-3 text-center">
                  Remaining: ₹{((job.target_amount - job.current_amount) / 100).toFixed(2)}
                </p>
              </div>
            )}

            {/* Apply as Worker */}
            {user?.role === 'worker' && job.status === 'open' && (
              <div className="card mb-6">
                <h3 className="text-lg font-bold mb-4">Apply as Worker</h3>
                <button
                  onClick={handleApplyAsWorker}
                  disabled={applyingAsWorker}
                  className="btn btn-secondary w-full"
                >
                  {applyingAsWorker ? 'Applying...' : 'Apply to Work'}
                </button>
              </div>
            )}

            {/* Job Info Box */}
            <div className="card">
              <h3 className="font-bold mb-4">Project Details</h3>
              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-gray-600">Status</p>
                  <p className="font-semibold capitalize">{job.status}</p>
                </div>
                <div>
                  <p className="text-gray-600">Category</p>
                  <p className="font-semibold capitalize">{job.job_category}</p>
                </div>
                <div>
                  <p className="text-gray-600">Created</p>
                  <p className="font-semibold">{new Date(job.created_at).toLocaleDateString()}</p>
                </div>
                <div>
                  <p className="text-gray-600">Contributors</p>
                  <p className="font-semibold">{contributors.length}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
