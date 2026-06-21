-- =============================================================================
-- Migration 004: Workout Plan Tables
-- FitTrack Pro Database Schema
-- =============================================================================
-- Description: Workout plan templates, their weekly day structure, and the
--              exercise prescriptions (sets / reps / rest) per day.
-- Run order: 4
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Table: workout_plans
-- ---------------------------------------------------------------------------

CREATE TABLE public.workout_plans (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by        UUID          NOT NULL
                                  REFERENCES public.profiles(id) ON DELETE CASCADE,

  -- Identity
  name              TEXT          NOT NULL
                                  CHECK (char_length(name) BETWEEN 2 AND 120),
  description       TEXT          CHECK (char_length(description) <= 2000),
  cover_image_url   TEXT,

  -- Classification
  category          public.plan_category_type  NOT NULL DEFAULT 'custom',
  difficulty        public.difficulty_level_type NOT NULL DEFAULT 'intermediate',
  duration_weeks    SMALLINT      NOT NULL DEFAULT 4
                                  CHECK (duration_weeks BETWEEN 1 AND 52),
  days_per_week     SMALLINT      NOT NULL DEFAULT 3
                                  CHECK (days_per_week BETWEEN 1 AND 7),
  avg_session_minutes SMALLINT    CHECK (avg_session_minutes BETWEEN 10 AND 300),
  equipment_needed  public.equipment_type[]  NOT NULL DEFAULT '{}',

  -- Sharing
  is_public         BOOLEAN       NOT NULL DEFAULT false,
  is_featured       BOOLEAN       NOT NULL DEFAULT false, -- curated by admins
  clone_count       INTEGER       NOT NULL DEFAULT 0 CHECK (clone_count >= 0),
  cloned_from       UUID          REFERENCES public.workout_plans(id) ON DELETE SET NULL,

  -- Active status for the owning user
  is_active         BOOLEAN       NOT NULL DEFAULT false,
  activated_at      TIMESTAMPTZ,
  completed_at      TIMESTAMPTZ,

  -- Audit
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  deleted_at        TIMESTAMPTZ,

  -- Constraints
  CONSTRAINT plan_completed_after_activated
    CHECK (completed_at IS NULL OR activated_at IS NULL OR completed_at > activated_at)
);

COMMENT ON TABLE public.workout_plans IS
  'User-created or system-curated weekly workout plan templates.';
COMMENT ON COLUMN public.workout_plans.cloned_from IS
  'Reference to the original plan this was copied from (template sharing).';

-- ---------------------------------------------------------------------------
-- Table: workout_days
-- ---------------------------------------------------------------------------
-- Each row = one training day within a plan (e.g. "Day 1 – Chest & Triceps")

CREATE TABLE public.workout_days (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id         UUID          NOT NULL
                                REFERENCES public.workout_plans(id) ON DELETE CASCADE,

  -- Schedule
  day_of_week     public.workout_day_type NOT NULL,
  week_number     SMALLINT      NOT NULL DEFAULT 1
                                CHECK (week_number >= 1),     -- for periodized plans
  day_name        TEXT          NOT NULL DEFAULT ''
                                CHECK (char_length(day_name) <= 80),
  description     TEXT          CHECK (char_length(description) <= 500),
  is_rest_day     BOOLEAN       NOT NULL DEFAULT false,
  display_order   SMALLINT      NOT NULL DEFAULT 0,

  -- Audit
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  deleted_at      TIMESTAMPTZ,

  -- One entry per (plan, week, day) combination
  CONSTRAINT workout_days_unique_slot
    UNIQUE (plan_id, week_number, day_of_week)
);

COMMENT ON TABLE public.workout_days IS
  'Individual training days within a workout plan.';

-- ---------------------------------------------------------------------------
-- Table: workout_day_exercises
-- ---------------------------------------------------------------------------
-- Junction between workout_days and exercises with prescription details.

CREATE TABLE public.workout_day_exercises (
  id                  UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  workout_day_id      UUID          NOT NULL
                                    REFERENCES public.workout_days(id) ON DELETE CASCADE,
  exercise_id         UUID          NOT NULL
                                    REFERENCES public.exercises(id),

  -- Order within the day
  display_order       SMALLINT      NOT NULL DEFAULT 0,

  -- Prescription
  target_sets         SMALLINT      NOT NULL DEFAULT 3
                                    CHECK (target_sets BETWEEN 1 AND 20),
  target_reps_min     SMALLINT      CHECK (target_reps_min >= 1),
  target_reps_max     SMALLINT      CHECK (target_reps_max >= 1),
  target_duration_secs INTEGER      CHECK (target_duration_secs > 0), -- for timed exercises
  target_distance_m   NUMERIC(8,1)  CHECK (target_distance_m > 0),
  target_weight_kg    NUMERIC(6,2)  CHECK (target_weight_kg >= 0),
  rest_seconds        SMALLINT      NOT NULL DEFAULT 90
                                    CHECK (rest_seconds BETWEEN 0 AND 600),

  -- RPE / Tempo (optional advanced programming)
  rpe_target          NUMERIC(3,1)  CHECK (rpe_target BETWEEN 1 AND 10),
  tempo               TEXT          CHECK (tempo ~ '^\d{1}\d{1}\d{1}\d{1}$'), -- e.g. '3010'

  -- Superset grouping
  superset_group      SMALLINT,     -- exercises with same value are superseted

  -- Coaching notes for this specific slot
  notes               TEXT          CHECK (char_length(notes) <= 500),

  -- Audit
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),

  CONSTRAINT reps_range_valid
    CHECK (target_reps_max IS NULL OR target_reps_min IS NULL
           OR target_reps_max >= target_reps_min)
);

COMMENT ON TABLE public.workout_day_exercises IS
  'Exercise prescription (sets, reps, rest) for a specific day in a workout plan.';
COMMENT ON COLUMN public.workout_day_exercises.tempo IS
  'Lifting tempo in EXCX notation (Eccentric/pause at bottom/Concentric/pause at top).';
