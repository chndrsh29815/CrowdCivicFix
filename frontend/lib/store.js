import { create } from 'zustand';
import { authAPI } from './api';

export const useStore = create((set) => ({
  user: null,
  token: null,
  isLoading: false,
  error: null,

  // Initialize from localStorage
  hydrate: () => {
    const token = localStorage.getItem('token');
    const user = localStorage.getItem('user');
    if (token && user) {
      set({ token, user: JSON.parse(user) });
    }
  },

  // Login/Register
  login: async (phoneNumber, name, role = 'worker', city = 'Pune') => {
    set({ isLoading: true, error: null });
    try {
      const response = await authAPI.register({
        phone_number: phoneNumber,
        name,
        role,
        city,
      });

      const { token, user } = response.data;
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      set({ token, user, isLoading: false });
      return { success: true, user };
    } catch (error) {
      set({ error: error.response?.data?.error || 'Login failed', isLoading: false });
      return { success: false };
    }
  },

  // Logout
  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    set({ user: null, token: null });
  },

  // Update profile
  updateProfile: async (data) => {
    set({ isLoading: true, error: null });
    try {
      const response = await authAPI.updateProfile(data);
      const user = response.data;
      localStorage.setItem('user', JSON.stringify(user));
      set({ user, isLoading: false });
      return { success: true, user };
    } catch (error) {
      set({ error: error.response?.data?.error || 'Update failed', isLoading: false });
      return { success: false };
    }
  },
}));
