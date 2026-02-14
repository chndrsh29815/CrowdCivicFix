import React, { useState, useEffect } from 'react';
import { useAuth } from '../lib/useAuth';
import { useRouter } from 'next/router';
import { jobsAPI } from '../lib/api';
import toast from 'react-hot-toast';

export default function Dashboard() {
  const router = useRouter();
  const { user, isAuthenticated, isLeader, logout } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newJob, setNewJob] = useState({
    title: '',
    description: '',
    target_amount: '',
    job_category: 'cleaning',
  });

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/login');
    } else {
      fetchJobs();
    }
  }, [isAuthenticated]);

  const fetchJobs = async () => {
    try {
      const response = await jobsAPI.getAll({ city: user?.city });
      setJobs(response.data);
    } catch (error) {
      toast.error('Failed to fetch jobs');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateJob = async (e) => {
    e.preventDefault();
    try {
      await jobsAPI.create({
        ...newJob,
        city: user?.city,
        status: 'open',
      });
      toast.success('Job created successfully!');
      setShowCreateForm(false);
      setNewJob({ title: '', description: '', target_amount: '', job_category: 'cleaning' });
      fetchJobs();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to create job');
    }
  };

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  if (!isAuthenticated) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow">
        <div className="container flex justify-between items-center py-4">
          <h1 className="text-2xl font-bold">CrowdCivicFix</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">{user?.name}</span>
            <span className="badge badge-success">{user?.role}</span>
            <button onClick={handleLogout} className="btn btn-secondary text-sm">
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="container py-8">
        {isLeader && (
          <div className="mb-8">
            <button
              onClick={() => setShowCreateForm(!showCreateForm)}
              className="btn btn-primary"
            >
              {showCreateForm ? 'Cancel' : '+ Create New Job'}
            </button>

            {showCreateForm && (
              <form onSubmit={handleCreateJob} className="card mt-4">
                <h2 className="text-xl font-bold mb-4">Create Job Request</h2>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Job Title</label>
                    <input
                      type="text"
                      placeholder="e.g., Pothole repair on Main Street"
                      value={newJob.title}
                      onChange={(e) => setNewJob({ ...newJob, title: e.target.value })}
                      required
                      className="form-input"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">Description</label>
                    <textarea
                      placeholder="Describe the work needed..."
                      rows="3"
                      value={newJob.description}
                      onChange={(e) => setNewJob({ ...newJob, description: e.target.value })}
                      className="form-input"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">Target Amount (₹)</label>
                      <input
                        type="number"
                        placeholder="Max ₹10,000"
                        max="10000"
                        value={newJob.target_amount}
                        onChange={(e) => setNewJob({ ...newJob, target_amount: e.target.value })}
                        required
                        className="form-input"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">Category</label>
                      <select
                        value={newJob.job_category}
                        onChange={(e) => setNewJob({ ...newJob, job_category: e.target.value })}
                        className="form-input"
                      >
                        <option value="cleaning">Cleaning</option>
                        <option value="repair">Repair</option>
                        <option value="disposal">Waste Disposal</option>
                        <option value="maintenance">Maintenance</option>
                      </select>
                    </div>
                  </div>

                  <button type="submit" className="btn btn-primary w-full">
                    Create Job
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Jobs List */}
        <div>
          <h2 className="text-2xl font-bold mb-4">Active Jobs</h2>

          {loading ? (
            <div className="text-center py-8">Loading...</div>
          ) : jobs.length === 0 ? (
            <div className="card text-center text-gray-500">No jobs yet</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {jobs.map((job) => (
                <div key={job.id} className="card cursor-pointer hover:shadow-lg transition">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-bold text-lg">{job.title}</h3>
                    <span className="badge badge-success text-xs">{job.status}</span>
                  </div>

                  <p className="text-gray-600 text-sm mb-3">{job.description}</p>

                  <div className="bg-gray-100 p-3 rounded-lg mb-3">
                    <div className="flex justify-between text-sm mb-2">
                      <span>Target: ₹{(job.target_amount / 100).toFixed(2)}</span>
                      <span>Raised: ₹{(job.current_amount / 100).toFixed(2)}</span>
                    </div>
                    <div className="bg-gray-300 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-green-500 h-full"
                        style={{ width: `${(job.current_amount / job.target_amount) * 100}%` }}
                      />
                    </div>
                  </div>

                  <button
                    onClick={() => router.push(`/jobs/${job.id}`)}
                    className="btn btn-primary w-full"
                  >
                    View Details
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
