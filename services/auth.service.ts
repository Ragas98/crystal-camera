import { supabase } from './supabase';
import { Session, User, AuthError } from '@supabase/supabase-js';

// ─── Result Types ──────────────────────────────────────────────────────────────

export interface AuthResult<T = void> {
  data: T | null;
  error: string | null;
}

export interface RegisterPayload {
  email: string;
  password: string;
  fullName: string;
  username?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

// ─── Error Normalizer ──────────────────────────────────────────────────────────

function normalizeError(error: AuthError | Error | unknown): string {
  if (!error) return 'An unknown error occurred.';

  const msg = (error as AuthError).message ?? (error as Error).message ?? String(error);

  // Map Supabase auth error messages to user-friendly strings
  const map: Record<string, string> = {
    'Invalid login credentials':
      'Incorrect email or password. Please try again.',
    'Email not confirmed':
      'Please verify your email before logging in.',
    'User already registered':
      'An account with this email already exists.',
    'Password should be at least 6 characters':
      'Password must be at least 6 characters long.',
    'Email rate limit exceeded':
      'Too many attempts. Please wait a few minutes and try again.',
    'Invalid email':
      'Please enter a valid email address.',
    'Signup is disabled':
      'Registrations are currently closed. Please contact support.',
    'Token has expired or is invalid':
      'This link has expired. Please request a new one.',
  };

  for (const [key, friendly] of Object.entries(map)) {
    if (msg.includes(key)) return friendly;
  }

  return msg;
}

// ─── Auth Service ──────────────────────────────────────────────────────────────

export const AuthService = {
  // ── 1. Email Registration ────────────────────────────────────────────────────
  async register(payload: RegisterPayload): Promise<AuthResult<User>> {
    try {
      const { data, error } = await supabase.auth.signUp({
        email: payload.email.trim().toLowerCase(),
        password: payload.password,
        options: {
          data: {
            full_name: payload.fullName.trim(),
            username: payload.username?.trim() ?? '',
          },
          // Redirect URL for email confirmation deep-link
          emailRedirectTo: 'fittrackpro://auth/confirm',
        },
      });

      if (error) return { data: null, error: normalizeError(error) };
      if (!data.user) return { data: null, error: 'Registration failed — no user returned.' };

      return { data: data.user, error: null };
    } catch (e) {
      return { data: null, error: normalizeError(e) };
    }
  },

  // ── 2. Email / Password Login ────────────────────────────────────────────────
  async login(payload: LoginPayload): Promise<AuthResult<Session>> {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: payload.email.trim().toLowerCase(),
        password: payload.password,
      });

      if (error) return { data: null, error: normalizeError(error) };
      if (!data.session) return { data: null, error: 'Login failed — no session returned.' };

      return { data: data.session, error: null };
    } catch (e) {
      return { data: null, error: normalizeError(e) };
    }
  },

  // ── 3. Google OAuth Login ────────────────────────────────────────────────────
  // Uses Supabase OAuth with expo-web-browser for the redirect flow.
  // The app scheme must be registered in Supabase → Authentication → URL Configuration.
  async loginWithGoogle(): Promise<AuthResult<string>> {
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: 'fittrackpro://auth/callback',
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
          skipBrowserRedirect: true, // We handle the redirect manually
        },
      });

      if (error) return { data: null, error: normalizeError(error) };
      if (!data.url) return { data: null, error: 'Could not initiate Google sign-in.' };

      // Return the OAuth URL — caller opens it with expo-web-browser
      return { data: data.url, error: null };
    } catch (e) {
      return { data: null, error: normalizeError(e) };
    }
  },

  // ── 4. Exchange OAuth Code for Session (deep-link callback) ─────────────────
  async handleOAuthCallback(url: string): Promise<AuthResult<Session>> {
    try {
      // Parse access_token / refresh_token from the redirect URL fragment
      const urlObj = new URL(url);
      const hashParams = new URLSearchParams(urlObj.hash.replace('#', ''));
      const accessToken = hashParams.get('access_token');
      const refreshToken = hashParams.get('refresh_token');

      if (!accessToken || !refreshToken) {
        // Try code exchange for PKCE flow
        const code = urlObj.searchParams.get('code');
        if (code) {
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) return { data: null, error: normalizeError(error) };
          return { data: data.session, error: null };
        }
        return { data: null, error: 'Invalid OAuth callback URL.' };
      }

      const { data, error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });

      if (error) return { data: null, error: normalizeError(error) };
      return { data: data.session, error: null };
    } catch (e) {
      return { data: null, error: normalizeError(e) };
    }
  },

  // ── 5. Forgot Password ───────────────────────────────────────────────────────
  async forgotPassword(email: string): Promise<AuthResult<void>> {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        {
          redirectTo: 'fittrackpro://auth/reset-password',
        },
      );

      if (error) return { data: null, error: normalizeError(error) };
      return { data: null, error: null };
    } catch (e) {
      return { data: null, error: normalizeError(e) };
    }
  },

  // ── 6. Reset Password (with token from deep-link) ───────────────────────────
  async resetPassword(newPassword: string): Promise<AuthResult<void>> {
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) return { data: null, error: normalizeError(error) };
      return { data: null, error: null };
    } catch (e) {
      return { data: null, error: normalizeError(e) };
    }
  },

  // ── 7. Change Email ──────────────────────────────────────────────────────────
  async changeEmail(email: string): Promise<AuthResult<void>> {
    try {
      const { error } = await supabase.auth.updateUser({
        email: email.trim().toLowerCase(),
      });

      if (error) return { data: null, error: normalizeError(error) };
      return { data: null, error: null };
    } catch (e) {
      return { data: null, error: normalizeError(e) };
    }
  },

  // ── 8. Update Password (authenticated user) ──────────────────────────────────
  async updatePassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<AuthResult<void>> {
    try {
      // Re-authenticate with current password first
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.email) return { data: null, error: 'Not authenticated.' };

      const { error: reAuthError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });
      if (reAuthError) return { data: null, error: 'Current password is incorrect.' };

      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) return { data: null, error: normalizeError(error) };

      return { data: null, error: null };
    } catch (e) {
      return { data: null, error: normalizeError(e) };
    }
  },

  // ── 8. Logout ────────────────────────────────────────────────────────────────
  async logout(): Promise<AuthResult<void>> {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) return { data: null, error: normalizeError(error) };
      return { data: null, error: null };
    } catch (e) {
      return { data: null, error: normalizeError(e) };
    }
  },

  // ── 9. Get Current Session ───────────────────────────────────────────────────
  async getSession(): Promise<Session | null> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      return session;
    } catch {
      return null;
    }
  },

  // ── 10. Refresh Session (JWT rotation) ──────────────────────────────────────
  async refreshSession(): Promise<AuthResult<Session>> {
    try {
      const { data, error } = await supabase.auth.refreshSession();
      if (error) return { data: null, error: normalizeError(error) };
      if (!data.session) return { data: null, error: 'Failed to refresh session.' };
      return { data: data.session, error: null };
    } catch (e) {
      return { data: null, error: normalizeError(e) };
    }
  },

  // ── 11. Resend Verification Email ────────────────────────────────────────────
  async resendVerificationEmail(email: string): Promise<AuthResult<void>> {
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo: 'fittrackpro://auth/confirm' },
      });
      if (error) return { data: null, error: normalizeError(error) };
      return { data: null, error: null };
    } catch (e) {
      return { data: null, error: normalizeError(e) };
    }
  },

  // ── 12. Delete Account ───────────────────────────────────────────────────────
  // Soft-delete profile then call Supabase Admin via Edge Function
  async deleteAccount(): Promise<AuthResult<void>> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return { data: null, error: 'Not authenticated.' };

      // Soft-delete profile row
      await supabase
        .from('profiles')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', user.id);

      // Call Edge Function to hard-delete via service_role
      const { error } = await supabase.functions.invoke('delete-account');
      if (error) return { data: null, error: normalizeError(error) };

      await supabase.auth.signOut();
      return { data: null, error: null };
    } catch (e) {
      return { data: null, error: normalizeError(e) };
    }
  },

  // ── 13. Subscribe to Auth State Changes ──────────────────────────────────────
  onAuthStateChange(
    callback: (event: string, session: Session | null) => void,
  ) {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => callback(event, session),
    );
    return subscription;
  },
};
