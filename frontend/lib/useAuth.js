import { useEffect } from 'react';
import { useStore } from './store';

export function useAuth() {
  const { user, token, login, logout, hydrate } = useStore();

  useEffect(() => {
    hydrate();
  }, []);

  const isAuthenticated = !!token;
  const isLeader = user?.role === 'leader';
  const isAdmin = user?.role === 'admin';

  return {
    user,
    token,
    isAuthenticated,
    isLeader,
    isAdmin,
    login,
    logout,
  };
}
