-- =============================================================================
-- Migration 002: Core User Tables
-- FitTrack Pro Database Schema
-- =============================================================================
-- Description: Creates the users, profiles, and settings tables.
--              `auth.users` is managed by Supabase Auth — profiles extends it.
-- Run order: 2
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Helper: Audit columns (applied to every table as inline columns)
-- All tables share:
--   created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
--   updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
--   deleted_at  TIMESTAMPTZ (NULL = active, NOT NULL = soft-deleted)
--   created_by  UUID (references auth.users for system tables)
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- Table: profiles
-- ---------------------------------------------------------------------------
-- Extends auth.users with fitness-specific metadata.
-- One-to-one relationship enforced by PRIMARY KEY = auth.users.id.

CREATE TABLE public.profiles (
  -- Identity
  id                  UUID          PRIMARY KEY
                                    REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Personal Info
  username            CITEXT        UNIQUE NOT NULL
                                    CHECK (char_length(username) BETWEEN 3 AND 30)
                                    CHECK (username ~ '^[a-zA-Z0-9_.-]+$'),
  display_name        TEXT          NOT NULL DEFAULT '',
  avatar_url          TEXT,
  bio                 TEXT          CHECK (char_length(bio) <= 500),
  date_of_birth       DATE,
  gender              public.gender_type,
  country_code        CHAR(2),      -- ISO 3166-1 alpha-2

  -- Physical Stats (for TDEE / macro calculations)
  height_cm           NUMERIC(5,1)  CHECK (height_cm BETWEEN 50 AND 300),
  weight_kg           NUMERIC(5,2)  CHECK (weight_kg BETWEEN 20 AND 600),
  body_fat_percentage NUMERIC(4,1)  CHECK (body_fat_percentage BETWEEN 1 AND 70),

  -- Fitness Profile
  fitness_goal        public.fitness_goal_type    NOT NULL DEFAULT 'general_fitness',
  activity_level      public.activity_level_type  NOT NULL DEFAULT 'moderately_active',
  unit_system         public.unit_system_type     NOT NULL DEFAULT 'metric',

  -- Derived / Computed (stored for performance)
  tdee_calories       INTEGER       CHECK (tdee_calories > 0),
  daily_calorie_goal  INTEGER       CHECK (daily_calorie_goal > 0),

  -- Gamification
  total_xp            INTEGER       NOT NULL DEFAULT 0 CHECK (total_xp >= 0),
  current_streak_days INTEGER       NOT NULL DEFAULT 0 CHECK (current_streak_days >= 0),
  longest_streak_days INTEGER       NOT NULL DEFAULT 0 CHECK (longest_streak_days >= 0),
  last_workout_date   DATE,

  -- Privacy
  is_public           BOOLEAN       NOT NULL DEFAULT false,
  allow_friend_requests BOOLEAN     NOT NULL DEFAULT true,

  -- Audit
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
  deleted_at          TIMESTAMPTZ,

  -- Constraints
  CONSTRAINT profiles_longest_gte_current
    CHECK (longest_streak_days >= current_streak_days)
);

COMMENT ON TABLE public.profiles IS
  'Extended user profile data supplementing Supabase auth.users.';
COMMENT ON COLUMN public.profiles.unit_system IS
  'Preferred unit system for displaying weights and distances.';
COMMENT ON COLUMN public.profiles.tdee_calories IS
  'Total Daily Energy Expenditure — recalculated on profile updates.';

-- ---------------------------------------------------------------------------
-- Table: settings
-- ---------------------------------------------------------------------------
-- One-to-one with profiles. Stores per-user application preferences.

CREATE TABLE public.settings (
  id                        UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                   UUID          NOT NULL UNIQUE
                                          REFERENCES public.profiles(id) ON DELETE CASCADE,

  -- Notifications
  push_notifications_enabled  BOOLEAN     NOT NULL DEFAULT true,
  workout_reminder_enabled    BOOLEAN     NOT NULL DEFAULT true,
  workout_reminder_time       TIME,
  nutrition_reminder_enabled  BOOLEAN     NOT NULL DEFAULT false,
  achievement_notifications   BOOLEAN     NOT NULL DEFAULT true,
  streak_alert_enabled        BOOLEAN     NOT NULL DEFAULT true,

  -- App Preferences
  default_rest_timer_seconds  INTEGER     NOT NULL DEFAULT 90
                                          CHECK (default_rest_timer_seconds BETWEEN 10 AND 600),
  auto_advance_exercises      BOOLEAN     NOT NULL DEFAULT false,
  show_weight_in_lbs          BOOLEAN     NOT NULL DEFAULT false,
  theme                       TEXT        NOT NULL DEFAULT 'dark'
                                          CHECK (theme IN ('dark', 'light', 'system')),
  language_code               TEXT        NOT NULL DEFAULT 'en'
                                          CHECK (language_code ~ '^[a-z]{2}$'),

  -- Privacy
  hide_from_leaderboard       BOOLEAN     NOT NULL DEFAULT false,
  share_workouts_publicly     BOOLEAN     NOT NULL DEFAULT false,

  -- Integrations
  apple_health_sync_enabled   BOOLEAN     NOT NULL DEFAULT false,
  google_fit_sync_enabled     BOOLEAN     NOT NULL DEFAULT false,

  -- Audit
  created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                  TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.settings IS
  'Per-user application settings and notification preferences.';

-- ---------------------------------------------------------------------------
-- Table: body_measurements
-- ---------------------------------------------------------------------------
-- Time-series snapshots of user body metrics. Multiple rows per user.

CREATE TABLE public.body_measurements (
  id                    UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID          NOT NULL
                                      REFERENCES public.profiles(id) ON DELETE CASCADE,
  measured_at           TIMESTAMPTZ   NOT NULL DEFAULT now(),

  -- Core metrics
  weight_kg             NUMERIC(5,2)  CHECK (weight_kg BETWEEN 20 AND 600),
  body_fat_percentage   NUMERIC(4,1)  CHECK (body_fat_percentage BETWEEN 1 AND 70),
  muscle_mass_kg        NUMERIC(5,2)  CHECK (muscle_mass_kg >= 0),
  water_percentage      NUMERIC(4,1)  CHECK (water_percentage BETWEEN 0 AND 100),
  bone_mass_kg          NUMERIC(4,2)  CHECK (bone_mass_kg >= 0),
  visceral_fat_level    SMALLINT      CHECK (visceral_fat_level BETWEEN 1 AND 59),
  bmi                   NUMERIC(4,1)  CHECK (bmi BETWEEN 10 AND 70),

  -- Circumference measurements (cm)
  chest_cm              NUMERIC(5,1),
  waist_cm              NUMERIC(5,1),
  hips_cm               NUMERIC(5,1),
  neck_cm               NUMERIC(5,1),
  left_bicep_cm         NUMERIC(5,1),
  right_bicep_cm        NUMERIC(5,1),
  left_thigh_cm         NUMERIC(5,1),
  right_thigh_cm        NUMERIC(5,1),
  left_calf_cm          NUMERIC(5,1),
  right_calf_cm         NUMERIC(5,1),
  shoulders_cm          NUMERIC(5,1),

  -- Optional notes
  notes                 TEXT          CHECK (char_length(notes) <= 1000),

  -- Measurement source
  source                TEXT          NOT NULL DEFAULT 'manual'
                                      CHECK (source IN ('manual', 'apple_health', 'google_fit', 'smart_scale')),

  -- Audit
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  deleted_at            TIMESTAMPTZ
);

COMMENT ON TABLE public.body_measurements IS
  'Time-series body composition snapshots — weight, BF%, and circumferences.';

-- ---------------------------------------------------------------------------
-- Table: progress_photos
-- ---------------------------------------------------------------------------

CREATE TABLE public.progress_photos (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID          NOT NULL
                                REFERENCES public.profiles(id) ON DELETE CASCADE,

  -- Storage reference (Supabase Storage bucket path)
  storage_path    TEXT          NOT NULL,
  thumbnail_path  TEXT,

  -- Metadata
  angle           public.photo_angle_type NOT NULL DEFAULT 'front',
  taken_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  weight_kg       NUMERIC(5,2),                       -- optional snapshot of weight on that day
  notes           TEXT          CHECK (char_length(notes) <= 500),
  is_public       BOOLEAN       NOT NULL DEFAULT false,

  -- Audit
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  deleted_at      TIMESTAMPTZ
);

COMMENT ON TABLE public.progress_photos IS
  'User progress photos stored in Supabase Storage with metadata.';
