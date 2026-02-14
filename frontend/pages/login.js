import React, { useState } from 'react';
import { useAuth } from '../lib/useAuth';
import { useRouter } from 'next/router';
import toast from 'react-hot-toast';

export default function Login() {
  const router = useRouter();
  const { login, isAuthenticated } = useAuth();
  const [formData, setFormData] = useState({
    phone_number: '',
    name: '',
    role: 'worker',
    city: 'Pune', // MVP: Only one city
  });
  const [loading, setLoading] = useState(false);

  if (isAuthenticated) {
    router.push('/dashboard');
    return null;
  }

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    const result = await login(
      formData.phone_number,
      formData.name,
      formData.role,
      formData.city
    );

    if (result.success) {
      toast.success('Login successful!');
      router.push('/dashboard');
    } else {
      toast.error('Login failed. Try again.');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-600 to-green-600 flex items-center justify-center p-4">
      <div className="card w-full max-w-md">
        <h1 className="text-3xl font-bold mb-2">CrowdCivicFix</h1>
        <p className="text-gray-600 mb-6">Community-driven civic solutions</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Phone Number</label>
            <input
              type="tel"
              name="phone_number"
              placeholder="9876543210"
              value={formData.phone_number}
              onChange={handleChange}
              required
              className="form-input"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Full Name</label>
            <input
              type="text"
              name="name"
              placeholder="Your name"
              value={formData.name}
              onChange={handleChange}
              required
              className="form-input"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">I am a</label>
            <select
              name="role"
              value={formData.role}
              onChange={handleChange}
              className="form-input"
            >
              <option value="worker">Worker</option>
              <option value="leader">Project Leader</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary w-full"
          >
            {loading ? 'Signing in...' : 'Sign In / Register'}
          </button>
        </form>

        <p className="text-xs text-gray-500 mt-4 text-center">
          By signing in, you agree to our terms and conditions
        </p>
      </div>
    </div>
  );
}
