/**
 * progress.service.ts
 * ──────────────────────────────────────────────────────────────────────────
 * Supabase API service layer for the Progress Tracking module.
 *
 * Handles:
 *  - fetchMeasurements()          — gets body composition history ordered by date
 *  - logMeasurement()             — inserts time-series weight/BF%/circumferences
 *  - deleteMeasurement()          — soft-deletes a measurement log entry
 *  - fetchProgressPhotos()        — gets user progress photos grouped or ordered
 *  - logProgressPhoto()           — saves progress photo metadata after storage upload
 *  - deleteProgressPhoto()        — removes progress photo entry
 *  - generateMonthlyReport()      — computes dynamic stats comparison for a month
 */

import { supabase } from './supabase';

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface BodyMeasurement {
  id: string;
  user_id: string;
  measured_at: string;
  weight_kg: number | null;
  body_fat_percentage: number | null;
  muscle_mass_kg: number | null;
  water_percentage: number | null;
  bone_mass_kg: number | null;
  visceral_fat_level: number | null;
  bmi: number | null;

  // Circumferences (cm)
  chest_cm: number | null;
  waist_cm: number | null;
  hips_cm: number | null;
  neck_cm: number | null;
  left_bicep_cm: number | null;
  right_bicep_cm: number | null;
  left_thigh_cm: number | null;
  right_thigh_cm: number | null;
  left_calf_cm: number | null;
  right_calf_cm: number | null;
  shoulders_cm: number | null;

  notes: string | null;
  source: 'manual' | 'apple_health' | 'google_fit' | 'smart_scale';
}

export type PhotoAngle = 'front' | 'back' | 'left_side' | 'right_side' | 'other';

export interface ProgressPhoto {
  id: string;
  user_id: string;
  storage_path: string;
  thumbnail_path: string | null;
  angle: PhotoAngle;
  taken_at: string;
  weight_kg: number | null;
  notes: string | null;
  is_public: boolean;
}

export interface MonthlyProgressReport {
  year: number;
  month: number;
  monthName: string;
  
  // Weights
  startWeight: number | null;
  endWeight: number | null;
  weightDelta: number | null;

  // Body Fat
  startFat: number | null;
  endFat: number | null;
  fatDelta: number | null;

  // Key measurements changes
  waistDelta: number | null;
  chestDelta: number | null;
  hipsDelta: number | null;

  // Counts
  workoutsCount: number;
  photosCount: number;
}

// ─── Fetch Measurements ────────────────────────────────────────────────────────

export async function fetchMeasurements(userId: string): Promise<BodyMeasurement[]> {
  try {
    const { data, error } = await supabase
      .from('body_measurements')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('measured_at', { ascending: false });

    if (error) {
      console.error('[ProgressService] fetchMeasurements error:', error.message);
      return [];
    }

    return (data || []).map(normalizeMeasurement);
  } catch (e) {
    console.error('[ProgressService] fetchMeasurements exception:', e);
    return [];
  }
}

// ─── Log New Measurement ───────────────────────────────────────────────────────

export async function logMeasurement(
  userId: string,
  metrics: Partial<Omit<BodyMeasurement, 'id' | 'user_id' | 'measured_at'>> & { measured_at?: string }
): Promise<boolean> {
  try {
    const payload = {
      user_id: userId,
      measured_at: metrics.measured_at || new Date().toISOString(),
      weight_kg: metrics.weight_kg !== undefined ? metrics.weight_kg : null,
      body_fat_percentage: metrics.body_fat_percentage !== undefined ? metrics.body_fat_percentage : null,
      muscle_mass_kg: metrics.muscle_mass_kg !== undefined ? metrics.muscle_mass_kg : null,
      water_percentage: metrics.water_percentage !== undefined ? metrics.water_percentage : null,
      bone_mass_kg: metrics.bone_mass_kg !== undefined ? metrics.bone_mass_kg : null,
      visceral_fat_level: metrics.visceral_fat_level !== undefined ? metrics.visceral_fat_level : null,
      bmi: metrics.bmi !== undefined ? metrics.bmi : null,

      chest_cm: metrics.chest_cm !== undefined ? metrics.chest_cm : null,
      waist_cm: metrics.waist_cm !== undefined ? metrics.waist_cm : null,
      hips_cm: metrics.hips_cm !== undefined ? metrics.hips_cm : null,
      neck_cm: metrics.neck_cm !== undefined ? metrics.neck_cm : null,
      left_bicep_cm: metrics.left_bicep_cm !== undefined ? metrics.left_bicep_cm : null,
      right_bicep_cm: metrics.right_bicep_cm !== undefined ? metrics.right_bicep_cm : null,
      left_thigh_cm: metrics.left_thigh_cm !== undefined ? metrics.left_thigh_cm : null,
      right_thigh_cm: metrics.right_thigh_cm !== undefined ? metrics.right_thigh_cm : null,
      left_calf_cm: metrics.left_calf_cm !== undefined ? metrics.left_calf_cm : null,
      right_calf_cm: metrics.right_calf_cm !== undefined ? metrics.right_calf_cm : null,
      shoulders_cm: metrics.shoulders_cm !== undefined ? metrics.shoulders_cm : null,
      
      notes: metrics.notes || null,
      source: metrics.source || 'manual',
    };

    const { error } = await supabase
      .from('body_measurements')
      .insert([payload]);

    if (error) {
      console.error('[ProgressService] logMeasurement DB error:', error.message);
      return false;
    }
    return true;
  } catch (e) {
    console.error('[ProgressService] logMeasurement exception:', e);
    return false;
  }
}

// ─── Delete Measurement Entry (Soft Delete) ───────────────────────────────────

export async function deleteMeasurement(userId: string, measurementId: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('body_measurements')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', measurementId)
      .eq('user_id', userId);

    if (error) {
      console.error('[ProgressService] deleteMeasurement DB error:', error.message);
      return false;
    }
    return true;
  } catch (e) {
    console.error('[ProgressService] deleteMeasurement exception:', e);
    return false;
  }
}

// ─── Fetch Progress Photos ─────────────────────────────────────────────────────

export async function fetchProgressPhotos(userId: string, angle?: PhotoAngle): Promise<ProgressPhoto[]> {
  try {
    let query = supabase
      .from('progress_photos')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('taken_at', { ascending: false });

    if (angle) {
      query = query.eq('angle', angle);
    }

    const { data, error } = await query;
    if (error) {
      console.error('[ProgressService] fetchProgressPhotos error:', error.message);
      return [];
    }

    return (data || []).map(normalizeProgressPhoto);
  } catch (e) {
    console.error('[ProgressService] fetchProgressPhotos exception:', e);
    return [];
  }
}

// ─── Log Progress Photo Metadata ───────────────────────────────────────────────

export async function logProgressPhoto(params: {
  userId: string;
  storagePath: string;
  thumbnailPath?: string;
  angle: PhotoAngle;
  weightKg?: number;
  notes?: string;
  isPublic?: boolean;
}): Promise<boolean> {
  const { userId, storagePath, thumbnailPath, angle, weightKg, notes, isPublic } = params;

  try {
    const { error } = await supabase
      .from('progress_photos')
      .insert([{
        user_id: userId,
        storage_path: storagePath,
        thumbnail_path: thumbnailPath || null,
        angle: angle,
        weight_kg: weightKg || null,
        notes: notes || null,
        is_public: !!isPublic,
        taken_at: new Date().toISOString(),
      }]);

    if (error) {
      console.error('[ProgressService] logProgressPhoto DB error:', error.message);
      return false;
    }
    return true;
  } catch (e) {
    console.error('[ProgressService] logProgressPhoto exception:', e);
    return false;
  }
}

// ─── Delete Progress Photo ────────────────────────────────────────────────────

export async function deleteProgressPhoto(userId: string, photoId: string, storagePath: string): Promise<boolean> {
  try {
    // 1. Delete actual object from Supabase Storage
    const { error: storageError } = await supabase.storage
      .from('progress_photos')
      .remove([storagePath]);

    if (storageError) {
      console.warn('[ProgressService] Storage file delete warning:', storageError.message);
    }

    // 2. Soft-delete row metadata from DB
    const { error: dbError } = await supabase
      .from('progress_photos')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', photoId)
      .eq('user_id', userId);

    if (dbError) {
      console.error('[ProgressService] deleteProgressPhoto DB error:', dbError.message);
      return false;
    }

    return true;
  } catch (e) {
    console.error('[ProgressService] deleteProgressPhoto exception:', e);
    return false;
  }
}

// ─── Generate Monthly Report ───────────────────────────────────────────────────

export async function generateMonthlyReport(
  userId: string,
  year: number,
  month: number
): Promise<MonthlyProgressReport> {
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const monthName = monthNames[month - 1];

  try {
    // Determine start and end date strings for queries
    const startDateStr = `${year}-${String(month).padStart(2, '0')}-01`;
    // Last day of month helper
    const lastDay = new Date(year, month, 0).getDate();
    const endDateStr = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

    // 1. Fetch measurements logged during this specific month
    const { data: monthData, error: mError } = await supabase
      .from('body_measurements')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .gte('measured_at', `${startDateStr}T00:00:00Z`)
      .lte('measured_at', `${endDateStr}T23:59:59Z`)
      .order('measured_at', { ascending: true });

    if (mError) {
      throw new Error(mError.message);
    }

    // 2. Fetch completed workouts in this month
    const { count: workoutsCount, error: wError } = await supabase
      .from('workout_sessions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('status', 'completed')
      .gte('started_at', `${startDateStr}T00:00:00Z`)
      .lte('started_at', `${endDateStr}T23:59:59Z`);

    if (wError) {
      throw new Error(wError.message);
    }

    // 3. Fetch progress photos taken in this month
    const { count: photosCount, error: pError } = await supabase
      .from('progress_photos')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .is('deleted_at', null)
      .gte('taken_at', `${startDateStr}T00:00:00Z`)
      .lte('taken_at', `${endDateStr}T23:59:59Z`);

    if (pError) {
      throw new Error(pError.message);
    }

    // Calculate metrics starting and ending values
    let startWeight: number | null = null;
    let endWeight: number | null = null;
    let weightDelta: number | null = null;

    let startFat: number | null = null;
    let endFat: number | null = null;
    let fatDelta: number | null = null;

    let waistDelta: number | null = null;
    let chestDelta: number | null = null;
    let hipsDelta: number | null = null;

    if (monthData && monthData.length > 0) {
      // Starting metrics of the month
      const startItem = monthData[0];
      const endItem = monthData[monthData.length - 1];

      startWeight = startItem.weight_kg ? Number(startItem.weight_kg) : null;
      endWeight = endItem.weight_kg ? Number(endItem.weight_kg) : null;
      if (startWeight !== null && endWeight !== null) {
        weightDelta = Number((endWeight - startWeight).toFixed(2));
      }

      startFat = startItem.body_fat_percentage ? Number(startItem.body_fat_percentage) : null;
      endFat = endItem.body_fat_percentage ? Number(endItem.body_fat_percentage) : null;
      if (startFat !== null && endFat !== null) {
        fatDelta = Number((endFat - startFat).toFixed(1));
      }

      // Circumference calculations
      const firstWaist = startItem.waist_cm ? Number(startItem.waist_cm) : null;
      const lastWaist = endItem.waist_cm ? Number(endItem.waist_cm) : null;
      if (firstWaist !== null && lastWaist !== null) {
        waistDelta = Number((lastWaist - firstWaist).toFixed(1));
      }

      const firstChest = startItem.chest_cm ? Number(startItem.chest_cm) : null;
      const lastChest = endItem.chest_cm ? Number(endItem.chest_cm) : null;
      if (firstChest !== null && lastChest !== null) {
        chestDelta = Number((lastChest - firstChest).toFixed(1));
      }

      const firstHips = startItem.hips_cm ? Number(startItem.hips_cm) : null;
      const lastHips = endItem.hips_cm ? Number(endItem.hips_cm) : null;
      if (firstHips !== null && lastHips !== null) {
        hipsDelta = Number((lastHips - firstHips).toFixed(1));
      }
    }

    return {
      year,
      month,
      monthName,
      startWeight,
      endWeight,
      weightDelta,
      startFat,
      endFat,
      fatDelta,
      waistDelta,
      chestDelta,
      hipsDelta,
      workoutsCount: workoutsCount || 0,
      photosCount: photosCount || 0,
    };
  } catch (e) {
    console.error(`[ProgressService] generateMonthlyReport failed for ${year}-${month}:`, e);
    return {
      year,
      month,
      monthName,
      startWeight: null,
      endWeight: null,
      weightDelta: null,
      startFat: null,
      endFat: null,
      fatDelta: null,
      waistDelta: null,
      chestDelta: null,
      hipsDelta: null,
      workoutsCount: 0,
      photosCount: 0,
    };
  }
}

// ─── Normalizer Helpers ─────────────────────────────────────────────────────────

function normalizeMeasurement(raw: any): BodyMeasurement {
  return {
    id: raw.id,
    user_id: raw.user_id,
    measured_at: raw.measured_at,
    weight_kg: raw.weight_kg ? Number(raw.weight_kg) : null,
    body_fat_percentage: raw.body_fat_percentage ? Number(raw.body_fat_percentage) : null,
    muscle_mass_kg: raw.muscle_mass_kg ? Number(raw.muscle_mass_kg) : null,
    water_percentage: raw.water_percentage ? Number(raw.water_percentage) : null,
    bone_mass_kg: raw.bone_mass_kg ? Number(raw.bone_mass_kg) : null,
    visceral_fat_level: raw.visceral_fat_level ? Number(raw.visceral_fat_level) : null,
    bmi: raw.bmi ? Number(raw.bmi) : null,

    chest_cm: raw.chest_cm ? Number(raw.chest_cm) : null,
    waist_cm: raw.waist_cm ? Number(raw.waist_cm) : null,
    hips_cm: raw.hips_cm ? Number(raw.hips_cm) : null,
    neck_cm: raw.neck_cm ? Number(raw.neck_cm) : null,
    left_bicep_cm: raw.left_bicep_cm ? Number(raw.left_bicep_cm) : null,
    right_bicep_cm: raw.right_bicep_cm ? Number(raw.right_bicep_cm) : null,
    left_thigh_cm: raw.left_thigh_cm ? Number(raw.left_thigh_cm) : null,
    right_thigh_cm: raw.right_thigh_cm ? Number(raw.right_thigh_cm) : null,
    left_calf_cm: raw.left_calf_cm ? Number(raw.left_calf_cm) : null,
    right_calf_cm: raw.right_calf_cm ? Number(raw.right_calf_cm) : null,
    shoulders_cm: raw.shoulders_cm ? Number(raw.shoulders_cm) : null,

    notes: raw.notes,
    source: raw.source || 'manual',
  };
}

function normalizeProgressPhoto(raw: any): ProgressPhoto {
  return {
    id: raw.id,
    user_id: raw.user_id,
    storage_path: raw.storage_path,
    thumbnail_path: raw.thumbnail_path,
    angle: raw.angle as PhotoAngle,
    taken_at: raw.taken_at,
    weight_kg: raw.weight_kg ? Number(raw.weight_kg) : null,
    notes: raw.notes,
    is_public: !!raw.is_public,
  };
}
