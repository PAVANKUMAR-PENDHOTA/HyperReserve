import { useEffect, type ReactNode } from 'react';
import { authApi } from '../api/authApi';
import { useAuthStore } from '../stores/authStore';

export default function AuthBootstrap({ children }: { children: ReactNode }) {
  const token = useAuthStore((state) => state.token);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const setUser = useAuthStore((state) => state.setUser);
  const logout = useAuthStore((state) => state.logout);
  const setHasHydrated = useAuthStore((state) => state.setHasHydrated);
  const setSessionVerified = useAuthStore((state) => state.setSessionVerified);

  useEffect(() => {
    if (!hasHydrated) return;
    if (!token) { setSessionVerified(true); return; }
    let active = true;
    setSessionVerified(false);
    authApi.me().then((user) => { if (active) { setUser(user); setSessionVerified(true); } }).catch((error: unknown) => {
      if (!active) return;
      const status = (error as { response?: { status?: number } })?.response?.status;
      if (status === 401 || status === 403) logout();
      // Do not erase a valid local session just because the API is temporarily unreachable.
      setSessionVerified(true);
    });
    return () => { active = false; };
  }, [hasHydrated, token, setUser, logout, setSessionVerified]);

  useEffect(() => {
    const handleExpired = () => logout();
    window.addEventListener('hyperreserve:session-expired', handleExpired);
    return () => window.removeEventListener('hyperreserve:session-expired', handleExpired);
  }, [logout]);

  useEffect(() => {
    // In case sessionStorage is unavailable/blocked, do not leave the router in a loading state.
    const timer = window.setTimeout(() => setHasHydrated(true), 1500);
    return () => window.clearTimeout(timer);
  }, [setHasHydrated]);

  return <>{children}</>;
}
