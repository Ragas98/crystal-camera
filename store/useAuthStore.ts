import { create } from 'zustand';
import { Session, User, Subscription } from '@supabase/supabase-js';
import { AuthService, RegisterPayload } from '../services/auth.service';
import { ProfileService, type ProfileUpdatePayload } from '../services/profile.service';
import { supabase } from '../services/supabase';

// ─── Types ─────────────────────────────────────────────────────────────────────

export interface UserProfile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  gender: string | null;
  weight_kg: number | null;
  height_cm: number | null;
  fitness_goal: string | null;
  activity_level: string | null;
  current_streak_days: number;
  total_xp: number;
  is_public: boolean;
  daily_calorie_goal: number | null;
  created_at: string;
  updated_at: string;
}

type AuthStatus =
  | 'idle'         // not yet initialized
  | 'loading'      // active async op
  | 'authenticated'
  | 'unauthenticated'
  | 'error';

interface AuthState {
  // Core session
  user: User | null;
  profile: UserProfile | null;
  session: Session | null;
  status: AuthStatus;
  error: string | null;

  // Initialization guard
  isInitialized: boolean;

  // Derived helpers
  isAuthenticated: boolean;
  isLoading: boolean;

  // ── Actions ──────────────────────────────────────────────────────────────────
  initializeAuth: () => Promise<void>;
  login: (email: string, password: string) => Promise<string | null>;
  register: (payload: RegisterPayload) => Promise<string | null>;
  loginWithGoogle: () => Promise<{ url: string | null; error: string | null }>;
  handleOAuthCallback: (url: string) => Promise<string | null>;
  forgotPassword: (email: string) => Promise<string | null>;
  resetPassword: (newPassword: string) => Promise<string | null>;
  updatePassword: (current: string, next: string) => Promise<string | null>;
  updateProfile: (payload: ProfileUpdatePayload) => Promise<string | null>;
  signOut: () => Promise<void>;
  fetchProfile: (userId: string) => Promise<UserProfile | null>;
  refreshProfile: () => Promise<void>;
  clearError: () => void;

  // Internal
  _setSession: (session: Session | null) => Promise<void>;
  _subscription: Subscription | null;
}

// ─── Store ─────────────────────────────────────────────────────────────────────

export const useAuthStore = create<AuthState>((set, get) => ({
  // ── State ──────────────────────────────────────────────────────────────────
  user: null,
  profile: null,
  session: null,
  status: 'idle',
  error: null,
  isInitialized: false,
  isAuthenticated: false,
  isLoading: false,
  _subscription: null,

  // ── Internal session setter ─────────────────────────────────────────────────
  _setSession: async (session) => {
    if (!session) {
      set({
        session: null,
        user: null,
        profile: null,
        status: 'unauthenticated',
        isAuthenticated: false,
        isLoading: false,
      });
      return;
    }

    set({ session, user: session.user, isLoading: true, status: 'loading' });

    const profile = await get().fetchProfile(session.user.id);

    set({
      profile,
      status: 'authenticated',
      isAuthenticated: true,
      isLoading: false,
      error: null,
    });
  },

  // ── Initialize Auth (run once on app mount) ─────────────────────────────────
  initializeAuth: async () => {
    if (get().isInitialized) return;

    set({ status: 'loading', isLoading: true });

    try {
      const session = await AuthService.getSession();
      await get()._setSession(session);

      // Subscribe to Supabase auth state changes
      const subscription = AuthService.onAuthStateChange(async (event, session) => {
        // Ignore INITIAL_SESSION — handled above
        if (event === 'INITIAL_SESSION') return;

        if (event === 'SIGNED_OUT' || !session) {
          await get()._setSession(null);
          return;
        }

        if (event === 'TOKEN_REFRESHED') {
          // Just update tokens without re-fetching profile
          set({ session, user: session.user });
          return;
        }

        await get()._setSession(session);
      });

      set({ isInitialized: true, _subscription: subscription });
    } catch (e) {
      console.error('[AuthStore] initializeAuth failed:', e);
      set({
        status: 'error',
        error: 'Failed to initialize session.',
        isInitialized: true,
        isLoading: false,
      });
    }
  },

  // ── Email Login ─────────────────────────────────────────────────────────────
  login: async (email, password) => {
    set({ isLoading: true, status: 'loading', error: null });

    const { data: session, error } = await AuthService.login({ email, password });

    if (error || !session) {
      set({ status: 'error', error, isLoading: false });
      return error ?? 'Login failed.';
    }

    await get()._setSession(session);
    return null; // null = success
  },

  // ── Email Registration ──────────────────────────────────────────────────────
  register: async (payload) => {
    set({ isLoading: true, status: 'loading', error: null });

    const { data: user, error } = await AuthService.register(payload);

    if (error || !user) {
      set({ status: 'error', error, isLoading: false });
      return error ?? 'Registration failed.';
    }

    // If email confirmation required, session will come via onAuthStateChange
    // If auto-confirm, grab it now
    const session = await AuthService.getSession();
    if (session) {
      await get()._setSession(session);
    } else {
      set({ status: 'unauthenticated', isLoading: false });
    }

    return null;
  },

  // ── Google OAuth ─────────────────────────────────────────────────────────────
  loginWithGoogle: async () => {
    set({ isLoading: true, error: null });
    const { data: url, error } = await AuthService.loginWithGoogle();
    set({ isLoading: false });

    if (error) {
      set({ error });
      return { url: null, error };
    }

    return { url: url ?? null, error: null };
  },

  // ── Handle OAuth deep-link callback ─────────────────────────────────────────
  handleOAuthCallback: async (url) => {
    set({ isLoading: true, status: 'loading', error: null });

    const { data: session, error } = await AuthService.handleOAuthCallback(url);

    if (error || !session) {
      set({ status: 'error', error, isLoading: false });
      return error ?? 'OAuth callback failed.';
    }

    await get()._setSession(session);
    return null;
  },

  // ── Forgot Password ─────────────────────────────────────────────────────────
  forgotPassword: async (email) => {
    set({ isLoading: true, error: null });
    const { error } = await AuthService.forgotPassword(email);
    set({ isLoading: false });

    if (error) {
      set({ error });
      return error;
    }

    return null;
  },

  // ── Reset Password (from deep-link, user already has session token) ──────────
  resetPassword: async (newPassword) => {
    set({ isLoading: true, error: null });
    const { error } = await AuthService.resetPassword(newPassword);
    set({ isLoading: false });

    if (error) {
      set({ error });
      return error;
    }

    return null;
  },

  // ── Update Password (authenticated) ─────────────────────────────────────────
  updatePassword: async (current, next) => {
    set({ isLoading: true, error: null });
    const { error } = await AuthService.updatePassword(current, next);
    set({ isLoading: false });

    if (error) {
      set({ error });
      return error;
    }

    return null;
  },

  // ── Update Profile ───────────────────────────────────────────────────────────
  updateProfile: async (payload) => {
    const userId = get().user?.id;
    if (!userId) return 'Not authenticated.';

    set({ isLoading: true, error: null });
    const { data, error } = await ProfileService.updateProfile(payload);
    set({ isLoading: false });

    if (error || !data) {
      set({ error: error ?? 'Profile update failed.' });
      return error ?? 'Profile update failed.';
    }

    set({ profile: data as unknown as UserProfile, error: null });
    return null;
  },

  // ── Sign Out ─────────────────────────────────────────────────────────────────
  signOut: async () => {
    set({ isLoading: true });

    // Unsubscribe from auth listener
    const sub = get()._subscription;
    if (sub) sub.unsubscribe();

    await AuthService.logout();

    set({
      user: null,
      profile: null,
      session: null,
      status: 'unauthenticated',
      isAuthenticated: false,
      isLoading: false,
      error: null,
      isInitialized: false,
      _subscription: null,
    });
  },

  // ── Fetch Profile from Supabase ──────────────────────────────────────────────
  fetchProfile: async (userId) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url, gender, weight_kg, height_cm, fitness_goal, activity_level, daily_calorie_goal, current_streak_days, total_xp, is_public, created_at, updated_at')
        .eq('id', userId)
        .is('deleted_at', null)
        .single();

      if (error) {
        console.error('[AuthStore] fetchProfile error:', error.message);
        return null;
      }

      return data as unknown as UserProfile;
    } catch (e) {
      console.error('[AuthStore] fetchProfile exception:', e);
      return null;
    }
  },

  // ── Re-fetch Profile (after profile updates) ─────────────────────────────────
  refreshProfile: async () => {
    const userId = get().user?.id;
    if (!userId) return;

    const profile = await get().fetchProfile(userId);
    if (profile) set({ profile });
  },

  // ── Clear Error ──────────────────────────────────────────────────────────────
  clearError: () => set({ error: null }),
}));
