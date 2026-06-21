import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { supabase } from '../services/supabase';

// ─── Constants ──────────────────────────────────────────────────────────────────

const SESSION_PERSIST_KEY = 'fittrack_active_session_v2';

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface ExerciseSpec {
  id: string;
  name: string;
  category: string;
  primaryMuscle?: string;
  secondaryMuscles?: string;
  targetSets: number;
  targetReps: number;
  restSeconds: number;
  notes?: string;           // coaching notes from workout_day_exercises
  workoutDayExerciseId?: string; // for PR linking
}

export interface SetLog {
  reps: number;
  weight: number;
  completed: boolean;
  isClean: boolean;
  userNotes?: string;
}

export type SessionStatus = 'idle' | 'active' | 'paused' | 'finishing';

// Offline-buffered set (synced when connectivity resumes)
interface OfflineSetBuffer {
  exerciseId: string;
  setIndex: number;
  reps: number;
  weight: number;
  isClean: boolean;
  loggedAt: string;
}

// Persisted session snapshot (stored in SecureStore)
interface PersistedSession {
  workoutLogId: string;
  workoutName: string;
  planId: string | null;
  workoutDayId: string | null;
  exercises: ExerciseSpec[];
  currentExerciseIndex: number;
  loggedSets: Record<string, SetLog[]>;
  startedAt: string;
  pausedDurationSecs: number;
  exerciseNotes: Record<string, string>;
  offlineBuffer: OfflineSetBuffer[];
}

// ─── Store Interface ─────────────────────────────────────────────────────────────

interface WorkoutState {
  // Session identity
  status: SessionStatus;
  workoutName: string;
  planId: string | null;
  workoutDayId: string | null;
  workoutLogId: string | null;
  startedAt: Date | null;

  // Exercise data
  exercises: ExerciseSpec[];
  currentExerciseIndex: number;
  loggedSets: Record<string, SetLog[]>;

  // Per-exercise user notes
  exerciseNotes: Record<string, string>;

  // Rest timer
  restTimeRemaining: number;
  restTimeTotal: number;
  timerActive: boolean;

  // Pause tracking (for net duration)
  pausedAt: Date | null;
  pausedDurationSecs: number;

  // Offline sync buffer
  offlineBuffer: OfflineSetBuffer[];

  // ── Actions ────────────────────────────────────────────────────────────────────
  startWorkout: (
    planId: string | null,
    workoutDayId: string | null,
    name: string,
    exercises: ExerciseSpec[]
  ) => Promise<string | null>;

  pauseWorkout: () => void;
  resumeWorkout: () => void;

  markSetComplete: (
    exerciseId: string,
    setIndex: number,
    reps: number,
    weight: number,
    isClean: boolean
  ) => void;

  updateSetLog: (
    exerciseId: string,
    setIndex: number,
    reps: number,
    weight: number,
    userNotes?: string
  ) => void;

  setExerciseNote: (exerciseId: string, note: string) => void;

  nextExercise: () => void;
  previousExercise: () => void;

  startRestTimer: (seconds: number) => void;
  stopRestTimer: () => void;
  tickRestTimer: () => void;

  finishWorkout: (caloriesBurned?: number) => Promise<boolean>;
  cancelWorkout: () => Promise<void>;

  tryResumeSession: () => Promise<boolean>;

  // Internal
  _persistSession: () => Promise<void>;
  _clearPersistedSession: () => Promise<void>;
  _flushOfflineBuffer: () => Promise<void>;
}

// ─── Store ───────────────────────────────────────────────────────────────────────

export const useWorkoutStore = create<WorkoutState>((set, get) => {
  let timerInterval: ReturnType<typeof setInterval> | null = null;

  const clearTimer = () => {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  };

  const resetState = (): Partial<WorkoutState> => ({
    status: 'idle',
    workoutName: '',
    planId: null,
    workoutDayId: null,
    workoutLogId: null,
    startedAt: null,
    exercises: [],
    currentExerciseIndex: 0,
    loggedSets: {},
    exerciseNotes: {},
    restTimeRemaining: 0,
    restTimeTotal: 0,
    timerActive: false,
    pausedAt: null,
    pausedDurationSecs: 0,
    offlineBuffer: [],
  });

  return {
    // ── Initial State ────────────────────────────────────────────────────────────
    status: 'idle',
    workoutName: '',
    planId: null,
    workoutDayId: null,
    workoutLogId: null,
    startedAt: null,
    exercises: [],
    currentExerciseIndex: 0,
    loggedSets: {},
    exerciseNotes: {},
    restTimeRemaining: 0,
    restTimeTotal: 0,
    timerActive: false,
    pausedAt: null,
    pausedDurationSecs: 0,
    offlineBuffer: [],

    // ── Start Workout ─────────────────────────────────────────────────────────────
    startWorkout: async (planId, workoutDayId, name, exercises) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      const initialLogs: Record<string, SetLog[]> = {};
      exercises.forEach(ex => {
        initialLogs[ex.id] = Array.from({ length: ex.targetSets }, () => ({
          reps: ex.targetReps,
          weight: 0,
          completed: false,
          isClean: true,
        }));
      });

      try {
        const { data, error } = await supabase
          .from('workout_sessions')
          .insert([{
            user_id: user.id,
            plan_id: planId,
            workout_day_id: workoutDayId,
            session_name: name,
            started_at: new Date().toISOString(),
            status: 'in_progress',
          }])
          .select()
          .single();

        if (error) {
          console.error('[WorkoutStore] Failed to create session header:', error);
          // Still allow offline mode — generate a local UUID
          // We won't block the workout start
          return null;
        }

        const newState: Partial<WorkoutState> = {
          status: 'active',
          workoutName: name,
          planId,
          workoutDayId,
          workoutLogId: data.id,
          startedAt: new Date(),
          exercises,
          currentExerciseIndex: 0,
          loggedSets: initialLogs,
          exerciseNotes: {},
          restTimeRemaining: 0,
          restTimeTotal: 0,
          timerActive: false,
          pausedAt: null,
          pausedDurationSecs: 0,
          offlineBuffer: [],
        };

        set(newState);

        // Persist to SecureStore for auto-resume
        setTimeout(() => get()._persistSession(), 0);

        return data.id;
      } catch (e) {
        console.error('[WorkoutStore] Exception starting session:', e);
        return null;
      }
    },

    // ── Pause Workout ─────────────────────────────────────────────────────────────
    pauseWorkout: () => {
      clearTimer();
      set({
        status: 'paused',
        timerActive: false,
        pausedAt: new Date(),
        restTimeRemaining: 0,
      });
      setTimeout(() => get()._persistSession(), 0);
    },

    // ── Resume Workout ────────────────────────────────────────────────────────────
    resumeWorkout: () => {
      const { pausedAt, pausedDurationSecs } = get();
      let additionalSecs = 0;
      if (pausedAt) {
        additionalSecs = Math.floor((Date.now() - pausedAt.getTime()) / 1000);
      }
      set({
        status: 'active',
        pausedAt: null,
        pausedDurationSecs: pausedDurationSecs + additionalSecs,
      });
      setTimeout(() => get()._persistSession(), 0);
    },

    // ── Mark Set Complete ─────────────────────────────────────────────────────────
    markSetComplete: (exerciseId, setIndex, reps, weight, isClean) => {
      const currentLogs = { ...get().loggedSets };
      if (!currentLogs[exerciseId]) return;

      currentLogs[exerciseId] = currentLogs[exerciseId].map((s, idx) =>
        idx === setIndex
          ? { ...s, reps, weight, completed: true, isClean }
          : s
      );

      // Buffer offline set for eventual sync
      const buffer = [...get().offlineBuffer, {
        exerciseId,
        setIndex,
        reps,
        weight,
        isClean,
        loggedAt: new Date().toISOString(),
      }];

      set({ loggedSets: currentLogs, offlineBuffer: buffer });

      // Trigger rest timer
      const currentEx = get().exercises[get().currentExerciseIndex];
      if (currentEx && currentEx.id === exerciseId && currentEx.restSeconds > 0) {
        get().startRestTimer(currentEx.restSeconds);
      }

      setTimeout(() => {
        get()._persistSession();
        get()._flushOfflineBuffer();
      }, 0);
    },

    // ── Update Set Log (weight/reps edit without completing) ──────────────────────
    updateSetLog: (exerciseId, setIndex, reps, weight, userNotes) => {
      const currentLogs = { ...get().loggedSets };
      if (!currentLogs[exerciseId] || !currentLogs[exerciseId][setIndex]) return;

      currentLogs[exerciseId][setIndex] = {
        ...currentLogs[exerciseId][setIndex],
        reps,
        weight,
        ...(userNotes !== undefined ? { userNotes } : {}),
      };

      set({ loggedSets: currentLogs });
      setTimeout(() => get()._persistSession(), 0);
    },

    // ── Set Exercise Note ─────────────────────────────────────────────────────────
    setExerciseNote: (exerciseId, note) => {
      set(state => ({
        exerciseNotes: { ...state.exerciseNotes, [exerciseId]: note },
      }));
      setTimeout(() => get()._persistSession(), 0);
    },

    // ── Navigation ────────────────────────────────────────────────────────────────
    nextExercise: () => {
      const { currentExerciseIndex, exercises } = get();
      if (currentExerciseIndex < exercises.length - 1) {
        clearTimer();
        set({ currentExerciseIndex: currentExerciseIndex + 1, timerActive: false, restTimeRemaining: 0 });
        setTimeout(() => get()._persistSession(), 0);
      }
    },

    previousExercise: () => {
      const { currentExerciseIndex } = get();
      if (currentExerciseIndex > 0) {
        clearTimer();
        set({ currentExerciseIndex: currentExerciseIndex - 1, timerActive: false, restTimeRemaining: 0 });
        setTimeout(() => get()._persistSession(), 0);
      }
    },

    // ── Rest Timer ────────────────────────────────────────────────────────────────
    startRestTimer: (seconds) => {
      clearTimer();
      set({ restTimeRemaining: seconds, restTimeTotal: seconds, timerActive: true });

      timerInterval = setInterval(() => {
        get().tickRestTimer();
      }, 1000);
    },

    stopRestTimer: () => {
      clearTimer();
      set({ timerActive: false, restTimeRemaining: 0 });
    },

    tickRestTimer: () => {
      const remaining = get().restTimeRemaining;
      if (remaining <= 1) {
        get().stopRestTimer();
      } else {
        set({ restTimeRemaining: remaining - 1 });
      }
    },

    // ── Finish Workout ────────────────────────────────────────────────────────────
    finishWorkout: async (caloriesBurned = 0) => {
      const { workoutLogId, loggedSets, exercises, startedAt, pausedDurationSecs } = get();
      if (!workoutLogId) return false;

      set({ status: 'finishing' });
      clearTimer();

      // Flush offline buffer first
      await get()._flushOfflineBuffer();

      // Compute duration (net of paused time)
      const now = new Date();
      const elapsedMs = startedAt ? now.getTime() - startedAt.getTime() : 0;
      const netMs = Math.max(0, elapsedMs - pausedDurationSecs * 1000);
      const durationMinutes = parseFloat((netMs / 60000).toFixed(1));

      // Compute summary stats
      let totalVolume = 0;
      let totalSets = 0;
      let totalReps = 0;

      exercises.forEach(ex => {
        const sets = loggedSets[ex.id] || [];
        sets.forEach(s => {
          if (s.completed) {
            totalVolume += s.weight * s.reps;
            totalSets += 1;
            totalReps += s.reps;
          }
        });
      });

      try {
        const { error } = await supabase
          .from('workout_sessions')
          .update({
            status: 'completed',
            ended_at: now.toISOString(),
            duration_minutes: durationMinutes,
            calories_burned: caloriesBurned > 0 ? caloriesBurned : null,
            total_volume_kg: totalVolume,
            total_sets_completed: totalSets,
            total_reps_completed: totalReps,
            paused_duration_secs: pausedDurationSecs,
          })
          .eq('id', workoutLogId);

        if (error) {
          console.error('[WorkoutStore] Failed to update session header:', error);
          // Don't fail — session is already partially logged
        }

        await get()._clearPersistedSession();
        set(resetState());
        return true;
      } catch (e) {
        console.error('[WorkoutStore] Exception finishing session:', e);
        await get()._clearPersistedSession();
        set(resetState());
        return false;
      }
    },

    // ── Cancel Workout ────────────────────────────────────────────────────────────
    cancelWorkout: async () => {
      const { workoutLogId } = get();
      clearTimer();

      if (workoutLogId) {
        supabase
          .from('workout_sessions')
          .update({ status: 'cancelled', ended_at: new Date().toISOString() })
          .eq('id', workoutLogId)
          .then();
      }

      await get()._clearPersistedSession();
      set(resetState());
    },

    // ── Auto-Resume: try to restore a persisted in-progress session ───────────────
    tryResumeSession: async () => {
      try {
        const raw = await SecureStore.getItemAsync(SESSION_PERSIST_KEY);
        if (!raw) return false;

        const saved: PersistedSession = JSON.parse(raw);

        // Verify the session still exists in Supabase and is in_progress
        const { data, error } = await supabase
          .from('workout_sessions')
          .select('id, status')
          .eq('id', saved.workoutLogId)
          .single();

        if (error || !data || data.status !== 'in_progress') {
          await SecureStore.deleteItemAsync(SESSION_PERSIST_KEY);
          return false;
        }

        // Restore state
        set({
          status: 'active',
          workoutName: saved.workoutName,
          planId: saved.planId,
          workoutDayId: saved.workoutDayId,
          workoutLogId: saved.workoutLogId,
          startedAt: new Date(saved.startedAt),
          exercises: saved.exercises,
          currentExerciseIndex: saved.currentExerciseIndex,
          loggedSets: saved.loggedSets,
          exerciseNotes: saved.exerciseNotes || {},
          pausedDurationSecs: saved.pausedDurationSecs,
          offlineBuffer: saved.offlineBuffer || [],
          restTimeRemaining: 0,
          restTimeTotal: 0,
          timerActive: false,
          pausedAt: null,
        });

        // Flush any buffered sets
        setTimeout(() => get()._flushOfflineBuffer(), 500);

        return true;
      } catch (e) {
        console.error('[WorkoutStore] tryResumeSession error:', e);
        return false;
      }
    },

    // ── Internal: Persist Session to SecureStore ──────────────────────────────────
    _persistSession: async () => {
      const {
        workoutLogId, workoutName, planId, workoutDayId, exercises,
        currentExerciseIndex, loggedSets, startedAt, pausedDurationSecs,
        exerciseNotes, offlineBuffer,
      } = get();

      if (!workoutLogId) return;

      const snapshot: PersistedSession = {
        workoutLogId,
        workoutName,
        planId,
        workoutDayId,
        exercises,
        currentExerciseIndex,
        loggedSets,
        startedAt: startedAt ? startedAt.toISOString() : new Date().toISOString(),
        pausedDurationSecs,
        exerciseNotes,
        offlineBuffer,
      };

      try {
        await SecureStore.setItemAsync(SESSION_PERSIST_KEY, JSON.stringify(snapshot));
      } catch (e) {
        console.warn('[WorkoutStore] Failed to persist session:', e);
      }
    },

    // ── Internal: Clear Persisted Session ────────────────────────────────────────
    _clearPersistedSession: async () => {
      try {
        await SecureStore.deleteItemAsync(SESSION_PERSIST_KEY);
      } catch {
        // Ignore
      }
    },

    // ── Internal: Flush offline buffer to Supabase ────────────────────────────────
    _flushOfflineBuffer: async () => {
      const { offlineBuffer, workoutLogId } = get();
      if (!workoutLogId || offlineBuffer.length === 0) return;

      const insertRows = offlineBuffer.map(item => ({
        session_id: workoutLogId,
        exercise_id: item.exerciseId,
        set_number: item.setIndex + 1,
        weight_kg: item.weight,
        reps_completed: item.reps,
        is_clean_rep: item.isClean,
        logged_at: item.loggedAt,
      }));

      try {
        const { error } = await supabase
          .from('workout_logs')
          .upsert(insertRows, { onConflict: 'session_id,exercise_id,set_number' });

        if (!error) {
          set({ offlineBuffer: [] });
          setTimeout(() => get()._persistSession(), 0);
        } else {
          console.warn('[WorkoutStore] Offline buffer flush failed (will retry):', error.message);
        }
      } catch (e) {
        console.warn('[WorkoutStore] Exception flushing buffer:', e);
      }
    },
  };
});
