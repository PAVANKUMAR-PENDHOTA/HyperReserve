import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { AuthUser } from '../types';

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  hasHydrated: boolean;
  sessionVerified: boolean;
  setSession: (user: AuthUser, token: string) => void;
  setUser: (user: AuthUser) => void;
  setHasHydrated: (value: boolean) => void;
  setSessionVerified: (value: boolean) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(persist((set) => ({
  user: null,
  token: null,
  hasHydrated: false,
  sessionVerified: false,
  setSession: (user, token) => set({ user, token, sessionVerified: true }),
  setUser: (user) => set({ user }),
  setHasHydrated: (hasHydrated) => set({ hasHydrated }),
  setSessionVerified: (sessionVerified) => set({ sessionVerified }),
  logout: () => set({ user: null, token: null, sessionVerified: true }),
}), {
  name: 'hyperreserve-session',
  storage: createJSONStorage(() => sessionStorage),
  partialize: (state) => ({ user: state.user, token: state.token } as AuthState),
  onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
}));
