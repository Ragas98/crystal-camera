/**
 * exercise.service.ts
 * ──────────────────────────────────────────────────────────────────────────
 * Supabase API layer for the Exercise Library module.
 *
 * Provides:
 *  - fetchExercises()       — paginated browse with muscle / equipment filters
 *  - searchExercises()      — fuzzy full-text search via RPC
 *  - fetchExerciseById()    — single exercise detail with videos
 *  - fetchCategories()      — all exercise categories with metadata
 *  - toggleFavorite()       — bookmark / un-bookmark an exercise
 *  - fetchFavoriteIds()     — set of exercise IDs the user has favorited
 *  - fetchPersonalRecord()  — user's all-time best for a given exercise
 */

import { supabase } from './supabase';

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface ExerciseCategory {
  id: string;
  name: string;
  slug: string;
  icon_name: string | null;
  color_hex: string | null;
  display_order: number;
}

export interface ExerciseVideo {
  id: string;
  cdn_url: string | null;
  storage_path: string;
  title: string;
  angle_label: string;
  duration_secs: number | null;
  is_primary: boolean;
  display_order: number;
}

export interface Exercise {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  instructions: string[];
  tips: string[];
  difficulty: 'beginner' | 'intermediate' | 'advanced' | 'elite';
  equipment: string[];
  primary_muscle: string;
  secondary_muscles: string[];
  is_compound: boolean;
  is_unilateral: boolean;
  tracks_weight: boolean;
  tracks_reps: boolean;
  tracks_duration_secs: boolean;
  thumbnail_url: string | null;
  animation_url: string | null;
  category: ExerciseCategory;
  videos?: ExerciseVideo[];
}

export interface PersonalRecord {
  best_weight_kg: number;
  best_reps: number;
  estimated_1rm_kg: number | null;
  achieved_at: string;
}

export interface ExerciseFilters {
  muscleGroup?: string;   // matches primary_muscle enum value
  equipment?: string;     // matches equipment enum value
  difficulty?: string;
  categorySlug?: string;
  isFavorite?: boolean;
  isCompound?: boolean;
}

export interface PaginatedResult<T> {
  data: T[];
  count: number;
  hasMore: boolean;
}

const PAGE_SIZE = 20;

// ─── Fetch Categories ──────────────────────────────────────────────────────────

export async function fetchCategories(): Promise<ExerciseCategory[]> {
  const { data, error } = await supabase
    .from('exercise_categories')
    .select('id, name, slug, icon_name, color_hex, display_order')
    .is('deleted_at', null)
    .order('display_order', { ascending: true });

  if (error) {
    console.error('[ExerciseService] fetchCategories error:', error.message);
    return [];
  }

  return (data ?? []) as ExerciseCategory[];
}

// ─── Browse Exercises (filtered, paginated) ────────────────────────────────────

export async function fetchExercises(
  filters: ExerciseFilters = {},
  page = 0
): Promise<PaginatedResult<Exercise>> {
  const from = page * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let query = supabase
    .from('exercises')
    .select(
      `id, name, slug, description, instructions, tips,
       difficulty, equipment, primary_muscle, secondary_muscles,
       is_compound, is_unilateral, tracks_weight, tracks_reps, tracks_duration_secs,
       thumbnail_url, animation_url,
       exercise_categories!inner (
         id, name, slug, icon_name, color_hex, display_order
       )`,
      { count: 'exact' }
    )
    .is('deleted_at', null)
    .eq('is_system', true)
    .range(from, to)
    .order('name', { ascending: true });

  if (filters.categorySlug) {
    query = query.eq('exercise_categories.slug', filters.categorySlug);
  }

  if (filters.muscleGroup) {
    query = query.eq('primary_muscle', filters.muscleGroup);
  }

  if (filters.equipment) {
    query = query.contains('equipment', [filters.equipment]);
  }

  if (filters.difficulty) {
    query = query.eq('difficulty', filters.difficulty);
  }

  if (filters.isCompound !== undefined) {
    query = query.eq('is_compound', filters.isCompound);
  }

  const { data, error, count } = await query;

  if (error) {
    console.error('[ExerciseService] fetchExercises error:', error.message);
    return { data: [], count: 0, hasMore: false };
  }

  const exercises = (data ?? []).map(normalizeExercise);
  const total = count ?? 0;

  return {
    data: exercises,
    count: total,
    hasMore: to < total - 1,
  };
}

// ─── Fuzzy Search via RPC ──────────────────────────────────────────────────────

export async function searchExercises(
  query: string,
  filters: ExerciseFilters = {},
  limit = 30
): Promise<Exercise[]> {
  if (!query.trim()) return [];

  // Use RPC for fuzzy trigram search
  const { data, error } = await supabase.rpc('search_exercises', {
    query: query.trim(),
    min_sim: 0.1,
    p_limit: limit,
    p_offset: 0,
  });

  if (error) {
    console.error('[ExerciseService] searchExercises RPC error:', error.message);
    // Fallback: simple ILIKE
    return fetchExercisesFallbackSearch(query, filters);
  }

  let results: any[] = data ?? [];

  // Apply client-side filter after RPC
  if (filters.muscleGroup) {
    results = results.filter(e => e.primary_muscle === filters.muscleGroup);
  }
  if (filters.equipment) {
    results = results.filter(e => (e.equipment as string[]).includes(filters.equipment!));
  }

  return results.map(r => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    description: r.description,
    instructions: [],
    tips: [],
    difficulty: r.difficulty as Exercise['difficulty'],
    equipment: r.equipment,
    primary_muscle: r.primary_muscle,
    secondary_muscles: r.secondary_muscles,
    is_compound: r.is_compound,
    is_unilateral: false,
    tracks_weight: true,
    tracks_reps: true,
    tracks_duration_secs: false,
    thumbnail_url: null,
    animation_url: null,
    category: {
      id: '',
      name: r.category_name,
      slug: r.category_slug,
      icon_name: null,
      color_hex: r.category_color,
      display_order: 0,
    },
  }));
}

// Fallback search when RPC is unavailable
async function fetchExercisesFallbackSearch(
  query: string,
  filters: ExerciseFilters
): Promise<Exercise[]> {
  let q = supabase
    .from('exercises')
    .select(`
      id, name, slug, description, instructions, tips,
      difficulty, equipment, primary_muscle, secondary_muscles,
      is_compound, is_unilateral, tracks_weight, tracks_reps, tracks_duration_secs,
      thumbnail_url, animation_url,
      exercise_categories!inner (id, name, slug, icon_name, color_hex, display_order)
    `)
    .is('deleted_at', null)
    .ilike('name', `%${query}%`)
    .limit(30);

  if (filters.muscleGroup) q = q.eq('primary_muscle', filters.muscleGroup);
  if (filters.equipment) q = q.contains('equipment', [filters.equipment]);

  const { data, error } = await q;
  if (error) return [];
  return (data ?? []).map(normalizeExercise);
}

// ─── Fetch Single Exercise with Videos ────────────────────────────────────────

export async function fetchExerciseById(id: string): Promise<Exercise | null> {
  const { data, error } = await supabase
    .from('exercises')
    .select(`
      id, name, slug, description, instructions, tips,
      difficulty, equipment, primary_muscle, secondary_muscles,
      is_compound, is_unilateral, tracks_weight, tracks_reps, tracks_duration_secs,
      thumbnail_url, animation_url,
      exercise_categories!inner (id, name, slug, icon_name, color_hex, display_order),
      exercise_videos (
        id, cdn_url, storage_path, title, angle_label,
        duration_secs, is_primary, display_order
      )
    `)
    .is('deleted_at', null)
    .eq('id', id)
    .single();

  if (error) {
    console.error('[ExerciseService] fetchExerciseById error:', error.message);
    return null;
  }

  return normalizeExercise(data);
}

// ─── Favorites ─────────────────────────────────────────────────────────────────

export async function fetchFavoriteIds(): Promise<Set<string>> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Set();

  const { data, error } = await supabase
    .from('user_exercise_favorites')
    .select('exercise_id')
    .eq('user_id', user.id);

  if (error) return new Set();
  return new Set((data ?? []).map(r => r.exercise_id as string));
}

export async function toggleFavorite(
  exerciseId: string,
  currentlyFavorited: boolean
): Promise<boolean> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;

  if (currentlyFavorited) {
    const { error } = await supabase
      .from('user_exercise_favorites')
      .delete()
      .eq('user_id', user.id)
      .eq('exercise_id', exerciseId);
    return !error;
  } else {
    const { error } = await supabase
      .from('user_exercise_favorites')
      .insert([{ user_id: user.id, exercise_id: exerciseId }]);
    return !error;
  }
}

// ─── Personal Record for a given exercise ─────────────────────────────────────

export async function fetchPersonalRecord(
  exerciseId: string
): Promise<PersonalRecord | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('personal_records')
    .select('best_weight_kg, best_reps, estimated_1rm_kg, achieved_at')
    .eq('user_id', user.id)
    .eq('exercise_id', exerciseId)
    .single();

  if (error || !data) return null;
  return data as PersonalRecord;
}

// ─── Internal normalizer ────────────────────────────────────────────────────────

function normalizeExercise(raw: any): Exercise {
  const cat = raw.exercise_categories;
  return {
    id: raw.id,
    name: raw.name,
    slug: raw.slug,
    description: raw.description ?? null,
    instructions: raw.instructions ?? [],
    tips: raw.tips ?? [],
    difficulty: raw.difficulty,
    equipment: raw.equipment ?? [],
    primary_muscle: raw.primary_muscle,
    secondary_muscles: raw.secondary_muscles ?? [],
    is_compound: raw.is_compound ?? false,
    is_unilateral: raw.is_unilateral ?? false,
    tracks_weight: raw.tracks_weight ?? true,
    tracks_reps: raw.tracks_reps ?? true,
    tracks_duration_secs: raw.tracks_duration_secs ?? false,
    thumbnail_url: raw.thumbnail_url ?? null,
    animation_url: raw.animation_url ?? null,
    category: Array.isArray(cat) ? cat[0] : cat,
    videos: (raw.exercise_videos ?? []).sort(
      (a: ExerciseVideo, b: ExerciseVideo) => a.display_order - b.display_order
    ),
  };
}
