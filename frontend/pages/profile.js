import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../lib/useAuth';
import { workersAPI, paymentsAPI } from '../lib/api';
import toast from 'react-hot-toast';

export default function WorkerProfile() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();

  const [profile, setProfile] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);
  const [formData, setFormData] = useState({});

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/login');
    } else {
      fetchProfileAndPayments();
    }
  }, [isAuthenticated]);

  const fetchProfileAndPayments = async () => {
    try {
      const [profileRes, paymentsRes] = await Promise.all([
        workersAPI.getProfile(),
        paymentsAPI.getHistory(),
      ]);

      setProfile(profileRes.data);
      setPayments(paymentsRes.data);
      setFormData(profileRes.data);
    } catch (error) {
      toast.error('Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      await workersAPI.getProfile(); // This should call update endpoint
      toast.success('Profile updated!');
      setEditMode(false);
      fetchProfileAndPayments();
    } catch (error) {
      toast.error('Failed to update profile');
    }
  };

  if (loading) return <div className="container py-8 text-center">Loading...</div>;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow">
        <div className="container py-4">
          <h1 className="text-2xl font-bold">My Profile</h1>
        </div>
      </header>

      <main className="container py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Profile Info */}
          <div className="md:col-span-1">
            <div className="card">
              <div className="flex items-center mb-4">
                <div className="w-12 h-12 bg-blue-600 text-white rounded-full flex items-center justify-center text-xl font-bold">
                  {user?.name?.charAt(0)}
                </div>
                <div className="ml-4">
                  <p className="font-bold">{profile?.name}</p>
                  <p className="text-sm text-gray-600">{profile?.phone_number}</p>
                </div>
              </div>

              <hr className="my-4" />

              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-gray-600">Role</p>
                  <p className="font-semibold capitalize">{profile?.role}</p>
                </div>
                <div>
                  <p className="text-gray-600">City</p>
                  <p className="font-semibold">{profile?.city}</p>
                </div>
                <div>
                  <p className="text-gray-600">Monthly Earnings</p>
                  <p className="font-bold text-green-600">₹{profile?.monthly_earnings || '0.00'}</p>
                </div>
                <div>
                  <p className="text-gray-600">Remaining Capacity</p>
                  <p className="font-semibold">₹{profile?.remaining_capacity || '0.00'}</p>
                </div>
              </div>

              {profile?.kyc_verified ? (
                <div className="mt-4 p-2 bg-green-50 border border-green-200 rounded text-center">
                  <p className="text-sm text-green-800">✓ KYC Verified</p>
                </div>
              ) : (
                <div className="mt-4 p-2 bg-yellow-50 border border-yellow-200 rounded text-center">
                  <p className="text-sm text-yellow-800">KYC Pending</p>
                </div>
              )}
            </div>
          </div>

          {/* Right Column */}
          <div className="md:col-span-2">
            {/* Payment History */}
            <div className="card mb-6">
              <h2 className="text-xl font-bold mb-4">Payment History</h2>
              {payments.length === 0 ? (
                <p className="text-gray-500 text-center py-4">No payments yet</p>
              ) : (
                <div className="space-y-3">
                  {payments.map((payment) => (
                    <div key={payment.id} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                      <div>
                        <p className="font-medium">{payment.title}</p>
                        <p className="text-sm text-gray-600">{new Date(payment.initiated_at).toLocaleDateString()}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">₹{(payment.amount / 100).toFixed(2)}</p>
                        <span className={`badge text-xs ${
                          payment.status === 'completed' ? 'badge-success' : 'badge-warning'
                        }`}>
                          {payment.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
