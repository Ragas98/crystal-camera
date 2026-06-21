import { AuthError } from '@supabase/supabase-js';
import { supabase } from './supabase';

export interface ProfileUpdatePayload {
  display_name?: string | null;
  username?: string | null;
  gender?: string | null;
  weight_kg?: number | null;
  height_cm?: number | null;
  fitness_goal?: string | null;
  activity_level?: string | null;
  is_public?: boolean;
}

export interface UserProfileRecord {
  id: string;
  username: string | null;
  display_name: string | null;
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

function normalizeError(error: AuthError | Error | unknown): string {
  if (!error) return 'An unknown error occurred.';

  const msg = (error as AuthError).message ?? (error as Error).message ?? String(error);
  const map: Record<string, string> = {
    'Invalid email': 'Please enter a valid email address.',
    'User already registered': 'That email is already in use.',
    'new email is the same as the old email': 'Enter a different email address.',
    'Email rate limit exceeded': 'Too many attempts. Please try again later.',
    'duplicate key value violates unique constraint': 'That username is already taken.',
    'violates foreign key constraint': 'Could not update profile because the account no longer exists.',
  };

  for (const [key, friendly] of Object.entries(map)) {
    if (msg.includes(key)) return friendly;
  }

  return msg;
}

const profileSelect = 'id, username, display_name, avatar_url, gender, weight_kg, height_cm, fitness_goal, activity_level, daily_calorie_goal, current_streak_days, total_xp, is_public, created_at, updated_at';

export const ProfileService = {
  async updateProfile(payload: ProfileUpdatePayload): Promise<{ data: UserProfileRecord | null; error: string | null }> {
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) return { data: null, error: normalizeError(userError) };
      if (!user) return { data: null, error: 'Not authenticated.' };

      const updates = {
        ...(payload.display_name !== undefined ? { display_name: payload.display_name?.trim() || null } : {}),
        ...(payload.username !== undefined ? { username: payload.username?.trim() || null } : {}),
        ...(payload.gender !== undefined ? { gender: payload.gender || null } : {}),
        ...(payload.weight_kg !== undefined ? { weight_kg: payload.weight_kg } : {}),
        ...(payload.height_cm !== undefined ? { height_cm: payload.height_cm } : {}),
        ...(payload.fitness_goal !== undefined ? { fitness_goal: payload.fitness_goal || null } : {}),
        ...(payload.activity_level !== undefined ? { activity_level: payload.activity_level || null } : {}),
        ...(payload.is_public !== undefined ? { is_public: payload.is_public } : {}),
        updated_at: new Date().toISOString(),
      };

      const { data: existing, error: existingError } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', user.id)
        .maybeSingle();

      if (existingError) return { data: null, error: normalizeError(existingError) };

      const query = existing
        ? supabase.from('profiles').update(updates).eq('id', user.id)
        : supabase.from('profiles').insert({ ...updates, id: user.id });

      const { data, error } = await query
        .select(profileSelect)
        .maybeSingle();

      if (error) return { data: null, error: normalizeError(error) };
      if (!data) return { data: null, error: 'Profile update failed.' };

      return { data, error: null };
    } catch (e) {
      return { data: null, error: normalizeError(e) };
    }
  },
};
