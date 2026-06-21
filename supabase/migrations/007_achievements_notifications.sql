-- =============================================================================
-- Migration 007: Achievements & Notifications Tables
-- FitTrack Pro Database Schema
-- =============================================================================
-- Description: Gamification layer — achievement definitions, user awards,
--              and in-app notification inbox.
-- Run order: 7
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Table: achievements
-- ---------------------------------------------------------------------------
-- System-defined achievement definitions (like badge blueprints).

CREATE TABLE public.achievements (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Identity
  name              TEXT          NOT NULL UNIQUE
                                  CHECK (char_length(name) BETWEEN 2 AND 80),
  slug              TEXT          NOT NULL UNIQUE
                                  CHECK (slug ~ '^[a-z0-9_-]+$'),
  description       TEXT          NOT NULL DEFAULT ''
                                  CHECK (char_length(description) <= 500),
  badge_icon        TEXT          NOT NULL DEFAULT 'trophy',  -- Ionicons name
  badge_color_hex   TEXT          CHECK (badge_color_hex ~ '^#[0-9A-Fa-f]{6}$'),

  -- Category & trigger
  category          public.achievement_category_type NOT NULL,
  xp_reward         INTEGER       NOT NULL DEFAULT 100
                                  CHECK (xp_reward >= 0),

  -- Trigger configuration (stored as JSON for flexibility)
  -- e.g. {"metric": "workout_count", "threshold": 10}
  trigger_config    JSONB         NOT NULL DEFAULT '{}',
  is_hidden         BOOLEAN       NOT NULL DEFAULT false,   -- surprise achievements
  is_repeatable     BOOLEAN       NOT NULL DEFAULT false,   -- e.g. monthly challenge

  -- Display
  display_order     SMALLINT      NOT NULL DEFAULT 0,
  tier              TEXT          NOT NULL DEFAULT 'bronze'
                                  CHECK (tier IN ('bronze', 'silver', 'gold', 'platinum', 'diamond')),

  -- Audit
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  deleted_at        TIMESTAMPTZ
);

COMMENT ON TABLE public.achievements IS
  'System-defined achievement / badge blueprints for the gamification layer.';
COMMENT ON COLUMN public.achievements.trigger_config IS
  'JSON config defining the metric and threshold required to unlock this achievement.';
COMMENT ON COLUMN public.achievements.is_hidden IS
  'Hidden achievements are not shown until unlocked (surprise mechanic).';

-- ---------------------------------------------------------------------------
-- Table: user_achievements
-- ---------------------------------------------------------------------------
-- Many-to-many join: which users have unlocked which achievements and when.

CREATE TABLE public.user_achievements (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID          NOT NULL
                                REFERENCES public.profiles(id) ON DELETE CASCADE,
  achievement_id  UUID          NOT NULL
                                REFERENCES public.achievements(id) ON DELETE CASCADE,

  -- Unlock event
  unlocked_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
  session_id      UUID          REFERENCES public.workout_sessions(id) ON DELETE SET NULL,

  -- Progress tracking (for multi-step achievements)
  progress_value  NUMERIC(10,2) NOT NULL DEFAULT 0,
  is_completed    BOOLEAN       NOT NULL DEFAULT true,

  -- Repeat tracking
  times_awarded   SMALLINT      NOT NULL DEFAULT 1
                                CHECK (times_awarded >= 1),

  -- Audit
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),

  -- Non-repeatable achievements unique per user
  CONSTRAINT user_achievements_unique
    UNIQUE NULLS NOT DISTINCT (user_id, achievement_id)
);

COMMENT ON TABLE public.user_achievements IS
  'Records of which achievements each user has unlocked and when.';

-- ---------------------------------------------------------------------------
-- Table: notifications
-- ---------------------------------------------------------------------------
-- In-app notification inbox per user.

CREATE TABLE public.notifications (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID          NOT NULL
                                REFERENCES public.profiles(id) ON DELETE CASCADE,

  -- Content
  type            public.notification_type NOT NULL,
  title           TEXT          NOT NULL
                                CHECK (char_length(title) BETWEEN 1 AND 120),
  body            TEXT          NOT NULL DEFAULT ''
                                CHECK (char_length(body) <= 500),
  image_url       TEXT,

  -- Deep-link payload
  action_type     TEXT          CHECK (action_type IN (
                                  'navigate', 'open_workout', 'open_achievement',
                                  'open_plan', 'external_url', 'none'
                                )),
  action_payload  JSONB         NOT NULL DEFAULT '{}',

  -- State
  is_read         BOOLEAN       NOT NULL DEFAULT false,
  read_at         TIMESTAMPTZ,
  is_pushed       BOOLEAN       NOT NULL DEFAULT false,  -- FCM push sent?
  pushed_at       TIMESTAMPTZ,

  -- Scheduling (for delayed / reminder notifications)
  scheduled_for   TIMESTAMPTZ,
  expires_at      TIMESTAMPTZ,

  -- Audit
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),

  CONSTRAINT notification_read_after_created
    CHECK (read_at IS NULL OR read_at >= created_at)
);

COMMENT ON TABLE public.notifications IS
  'In-app notification inbox — supports deep-linking and FCM push tracking.';
COMMENT ON COLUMN public.notifications.action_payload IS
  'JSON payload for navigation: e.g. {"screen": "workout-session", "id": "..."}';
