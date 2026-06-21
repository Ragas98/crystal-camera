-- =============================================================================
-- Migration 003: Exercise Catalog Tables
-- FitTrack Pro Database Schema
-- =============================================================================
-- Description: Global exercise library — categories, exercises, muscle targets,
--              and video/media assets. System-owned (not user-specific).
-- Run order: 3
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Table: exercise_categories
-- ---------------------------------------------------------------------------

CREATE TABLE public.exercise_categories (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name          CITEXT      NOT NULL UNIQUE
                            CHECK (char_length(name) BETWEEN 2 AND 60),
  slug          TEXT        NOT NULL UNIQUE
                            CHECK (slug ~ '^[a-z0-9-]+$'),
  description   TEXT,
  icon_name     TEXT,                             -- Ionicons / SF Symbol name
  color_hex     TEXT        CHECK (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  display_order SMALLINT    NOT NULL DEFAULT 0,

  -- Audit
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at    TIMESTAMPTZ
);

COMMENT ON TABLE public.exercise_categories IS
  'Top-level groupings for exercises (Chest, Back, Legs, Cardio, etc.).';

-- ---------------------------------------------------------------------------
-- Table: exercises
-- ---------------------------------------------------------------------------

CREATE TABLE public.exercises (
  id                    UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id           UUID          NOT NULL
                                      REFERENCES public.exercise_categories(id),

  -- Identity
  name                  CITEXT        NOT NULL UNIQUE
                                      CHECK (char_length(name) BETWEEN 2 AND 120),
  slug                  TEXT          NOT NULL UNIQUE
                                      CHECK (slug ~ '^[a-z0-9-]+$'),
  description           TEXT,
  instructions          TEXT[],       -- Ordered array of step-by-step cues
  tips                  TEXT[],       -- Coaching tips / common mistakes

  -- Classification
  difficulty            public.difficulty_level_type NOT NULL DEFAULT 'intermediate',
  equipment             public.equipment_type[]       NOT NULL DEFAULT ARRAY['bodyweight'::public.equipment_type],
  primary_muscle        public.muscle_group_type      NOT NULL,
  secondary_muscles     public.muscle_group_type[]    NOT NULL DEFAULT '{}',

  -- Media
  thumbnail_url         TEXT,
  animation_url         TEXT,         -- GIF demonstrating the movement

  -- Metrics tracking config
  tracks_weight         BOOLEAN       NOT NULL DEFAULT true,
  tracks_reps           BOOLEAN       NOT NULL DEFAULT true,
  tracks_duration_secs  BOOLEAN       NOT NULL DEFAULT false,
  tracks_distance_m     BOOLEAN       NOT NULL DEFAULT false,
  tracks_calories       BOOLEAN       NOT NULL DEFAULT false,

  -- Computed (materialized for quick queries)
  is_compound           BOOLEAN       NOT NULL DEFAULT false,
  is_unilateral         BOOLEAN       NOT NULL DEFAULT false,  -- e.g. single-leg curl

  -- Source
  is_system             BOOLEAN       NOT NULL DEFAULT true,   -- false = user-created
  created_by            UUID          REFERENCES auth.users(id) ON DELETE SET NULL,

  -- Audit
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  deleted_at            TIMESTAMPTZ
);

COMMENT ON TABLE public.exercises IS
  'Global exercise library shared across all users and workout plans.';
COMMENT ON COLUMN public.exercises.instructions IS
  'Ordered array of coaching cues for correct form execution.';
COMMENT ON COLUMN public.exercises.tracks_duration_secs IS
  'True for timed exercises like planks, hollow holds, or cardio intervals.';

-- ---------------------------------------------------------------------------
-- Table: exercise_videos
-- ---------------------------------------------------------------------------

CREATE TABLE public.exercise_videos (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  exercise_id     UUID          NOT NULL
                                REFERENCES public.exercises(id) ON DELETE CASCADE,

  -- Storage
  storage_path    TEXT          NOT NULL,   -- Supabase Storage path
  cdn_url         TEXT,                     -- CDN-accelerated public URL

  -- Metadata
  title           TEXT          NOT NULL DEFAULT '',
  description     TEXT,
  duration_secs   INTEGER       CHECK (duration_secs > 0),
  resolution      TEXT          CHECK (resolution IN ('480p', '720p', '1080p', '4k')),
  file_size_bytes BIGINT        CHECK (file_size_bytes > 0),
  angle_label     TEXT          DEFAULT 'side',    -- 'side', 'front', 'close-up'
  is_primary      BOOLEAN       NOT NULL DEFAULT false,
  display_order   SMALLINT      NOT NULL DEFAULT 0,

  -- Audit
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  deleted_at      TIMESTAMPTZ
);

COMMENT ON TABLE public.exercise_videos IS
  'Video assets for exercises stored in Supabase Storage.';
