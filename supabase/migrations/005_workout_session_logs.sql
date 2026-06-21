-- =============================================================================
-- Migration 005: Workout Session & Logging Tables
-- FitTrack Pro Database Schema
-- =============================================================================
-- Description: Records actual workout execution — session headers, per-exercise
--              set logs, and personal records.
-- Run order: 5
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Table: workout_sessions
-- ---------------------------------------------------------------------------
-- One row per gym session (the "header" of the workout log).

CREATE TABLE public.workout_sessions (
  id                    UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID          NOT NULL
                                      REFERENCES public.profiles(id) ON DELETE CASCADE,

  -- Source plan (nullable — user may do a free/unplanned session)
  plan_id               UUID          REFERENCES public.workout_plans(id) ON DELETE SET NULL,
  workout_day_id        UUID          REFERENCES public.workout_days(id) ON DELETE SET NULL,

  -- Identity
  session_name          TEXT          NOT NULL DEFAULT ''
                                      CHECK (char_length(session_name) <= 120),
  status                public.session_status_type NOT NULL DEFAULT 'in_progress',

  -- Timing
  started_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  ended_at              TIMESTAMPTZ,
  paused_duration_secs  INTEGER       NOT NULL DEFAULT 0
                                      CHECK (paused_duration_secs >= 0),
  duration_minutes      NUMERIC(6,1)  CHECK (duration_minutes >= 0),

  -- Summary Stats (denormalized for list performance)
  total_volume_kg       NUMERIC(10,2) NOT NULL DEFAULT 0
                                      CHECK (total_volume_kg >= 0),
  total_sets_completed  SMALLINT      NOT NULL DEFAULT 0
                                      CHECK (total_sets_completed >= 0),
  total_reps_completed  INTEGER       NOT NULL DEFAULT 0
                                      CHECK (total_reps_completed >= 0),
  calories_burned       NUMERIC(7,1)  CHECK (calories_burned >= 0),
  avg_heart_rate_bpm    SMALLINT      CHECK (avg_heart_rate_bpm BETWEEN 30 AND 250),
  max_heart_rate_bpm    SMALLINT      CHECK (max_heart_rate_bpm BETWEEN 30 AND 250),

  -- Personal notes
  session_notes         TEXT          CHECK (char_length(session_notes) <= 2000),
  perceived_difficulty  SMALLINT      CHECK (perceived_difficulty BETWEEN 1 AND 10), -- RPE
  mood_rating           SMALLINT      CHECK (mood_rating BETWEEN 1 AND 5),

  -- Geolocation (for outdoor workouts)
  location_name         TEXT          CHECK (char_length(location_name) <= 120),
  latitude              NUMERIC(9,6),
  longitude             NUMERIC(9,6),

  -- Audit
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  deleted_at            TIMESTAMPTZ,

  -- Constraints
  CONSTRAINT session_ended_after_started
    CHECK (ended_at IS NULL OR ended_at > started_at),
  CONSTRAINT session_hr_range
    CHECK (max_heart_rate_bpm IS NULL OR avg_heart_rate_bpm IS NULL
           OR max_heart_rate_bpm >= avg_heart_rate_bpm)
);

COMMENT ON TABLE public.workout_sessions IS
  'Header record for a single gym/workout session.';
COMMENT ON COLUMN public.workout_sessions.total_volume_kg IS
  'Denormalized sum of (weight_kg × reps_completed) for all sets in the session.';
COMMENT ON COLUMN public.workout_sessions.paused_duration_secs IS
  'Total seconds the session timer was paused (excluded from net duration).';

-- ---------------------------------------------------------------------------
-- Table: workout_logs
-- ---------------------------------------------------------------------------
-- One row per completed set within a session.

CREATE TABLE public.workout_logs (
  id                  UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id          UUID          NOT NULL
                                    REFERENCES public.workout_sessions(id) ON DELETE CASCADE,
  exercise_id         UUID          NOT NULL
                                    REFERENCES public.exercises(id),

  -- Prescribed reference (optional — for plan-based sessions)
  workout_day_exercise_id UUID      REFERENCES public.workout_day_exercises(id) ON DELETE SET NULL,

  -- Set info
  set_number          SMALLINT      NOT NULL CHECK (set_number >= 1),
  set_type            public.set_type_enum NOT NULL DEFAULT 'normal',

  -- Performance data
  reps_target         SMALLINT      CHECK (reps_target >= 0),
  reps_completed      SMALLINT      NOT NULL DEFAULT 0
                                    CHECK (reps_completed >= 0),
  weight_kg           NUMERIC(7,2)  NOT NULL DEFAULT 0
                                    CHECK (weight_kg >= 0),
  duration_secs       INTEGER       CHECK (duration_secs >= 0),
  distance_m          NUMERIC(8,1)  CHECK (distance_m >= 0),

  -- Quality tracking
  is_personal_record  BOOLEAN       NOT NULL DEFAULT false,
  rpe_actual          NUMERIC(3,1)  CHECK (rpe_actual BETWEEN 1 AND 10),
  is_clean_rep        BOOLEAN       NOT NULL DEFAULT true,  -- good form?

  -- Rest tracking
  rest_duration_secs  INTEGER       CHECK (rest_duration_secs >= 0),

  -- Ordering
  display_order       SMALLINT      NOT NULL DEFAULT 0,

  -- Notes
  notes               TEXT          CHECK (char_length(notes) <= 500),

  -- Audit
  logged_at           TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),

  -- A set_number is unique per exercise per session
  CONSTRAINT workout_logs_unique_set
    UNIQUE (session_id, exercise_id, set_number)
);

COMMENT ON TABLE public.workout_logs IS
  'Individual set records within a workout session.';
COMMENT ON COLUMN public.workout_logs.is_personal_record IS
  'Flagged true when this set weight/reps exceeds the users all-time best.';
COMMENT ON COLUMN public.workout_logs.is_clean_rep IS
  'Coach/athlete quality flag — false indicates form breakdown or assisted rep.';

-- ---------------------------------------------------------------------------
-- Table: personal_records
-- ---------------------------------------------------------------------------
-- Maintains the current best for each (user, exercise) pair.
-- Updated by trigger when a new workout_log is inserted.

CREATE TABLE public.personal_records (
  id                  UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID          NOT NULL
                                    REFERENCES public.profiles(id) ON DELETE CASCADE,
  exercise_id         UUID          NOT NULL
                                    REFERENCES public.exercises(id),

  -- Bests
  best_weight_kg      NUMERIC(7,2)  NOT NULL DEFAULT 0,
  best_reps           SMALLINT      NOT NULL DEFAULT 0,
  best_volume_kg      NUMERIC(10,2) NOT NULL DEFAULT 0, -- weight × reps in one set
  best_duration_secs  INTEGER,
  best_distance_m     NUMERIC(8,1),
  estimated_1rm_kg    NUMERIC(7,2), -- Brzycki formula: w × 36 / (37 - r)

  -- Record source
  achieved_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
  session_id          UUID          REFERENCES public.workout_sessions(id) ON DELETE SET NULL,
  log_id              UUID          REFERENCES public.workout_logs(id) ON DELETE SET NULL,

  -- Audit
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),

  CONSTRAINT pr_unique_per_user_exercise UNIQUE (user_id, exercise_id)
);

COMMENT ON TABLE public.personal_records IS
  'Current all-time best performance per user per exercise. Auto-maintained by trigger.';
COMMENT ON COLUMN public.personal_records.estimated_1rm_kg IS
  'Brzycki estimated one-rep-max. Recalculated on each new PR.';
