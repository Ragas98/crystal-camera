-- =============================================================================
-- Migration 010: Database Functions & Triggers
-- FitTrack Pro Database Schema
-- =============================================================================
-- Description: Automated behaviors wired to table events:
--   • updated_at auto-stamp on every UPDATE
--   • Auto-create profile + settings rows on auth.users INSERT
--   • Personal record upsert on workout_log INSERT
--   • Session volume/stats denormalization on workout_log INSERT/UPDATE
--   • Streak recalculation on workout_session completion
--   • Achievement progress evaluation on key events
--   • Brzycki 1RM calculation helper
-- Run order: 10
-- =============================================================================

-- ===========================================================================
-- 1. Generic updated_at trigger function
-- ===========================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.set_updated_at IS
  'Generic trigger function that stamps updated_at = now() on every UPDATE.';

-- Wire to every auditable table
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_settings_updated_at
  BEFORE UPDATE ON public.settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_body_measurements_updated_at
  BEFORE UPDATE ON public.body_measurements
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_progress_photos_updated_at
  BEFORE UPDATE ON public.progress_photos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_exercise_categories_updated_at
  BEFORE UPDATE ON public.exercise_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_exercises_updated_at
  BEFORE UPDATE ON public.exercises
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_exercise_videos_updated_at
  BEFORE UPDATE ON public.exercise_videos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_workout_plans_updated_at
  BEFORE UPDATE ON public.workout_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_workout_days_updated_at
  BEFORE UPDATE ON public.workout_days
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_workout_day_exercises_updated_at
  BEFORE UPDATE ON public.workout_day_exercises
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_workout_sessions_updated_at
  BEFORE UPDATE ON public.workout_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_workout_logs_updated_at
  BEFORE UPDATE ON public.workout_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_personal_records_updated_at
  BEFORE UPDATE ON public.personal_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_food_items_updated_at
  BEFORE UPDATE ON public.food_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_nutrition_logs_updated_at
  BEFORE UPDATE ON public.nutrition_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_nutrition_goals_updated_at
  BEFORE UPDATE ON public.nutrition_goals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_achievements_updated_at
  BEFORE UPDATE ON public.achievements
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_notifications_updated_at
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ===========================================================================
-- 2. Auto-create profile + settings on new auth user
-- ===========================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _username  TEXT;
  _display   TEXT;
BEGIN
  -- Derive initial username from email local-part; sanitize to allowed chars
  _username := regexp_replace(
    split_part(NEW.email, '@', 1),
    '[^a-zA-Z0-9_.-]', '', 'g'
  );

  -- Ensure minimum length and uniqueness suffix if needed
  IF char_length(_username) < 3 THEN
    _username := _username || '_usr';
  END IF;

  -- Append random suffix if username already taken
  WHILE EXISTS (SELECT 1 FROM public.profiles WHERE username = _username) LOOP
    _username := _username || floor(random() * 9000 + 1000)::TEXT;
  END LOOP;

  _display := COALESCE(
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'name',
    _username
  );

  -- Insert profile row
  INSERT INTO public.profiles (
    id,
    username,
    display_name,
    avatar_url
  ) VALUES (
    NEW.id,
    _username,
    _display,
    NEW.raw_user_meta_data->>'avatar_url'
  );

  -- Insert default settings row
  INSERT INTO public.settings (user_id)
  VALUES (NEW.id);

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.handle_new_user IS
  'Fires on auth.users INSERT — bootstraps profile and settings rows automatically.';

CREATE TRIGGER trg_on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ===========================================================================
-- 3. Brzycki 1RM Estimation Helper
-- ===========================================================================

CREATE OR REPLACE FUNCTION public.calc_1rm_brzycki(
  weight_kg NUMERIC,
  reps      INTEGER
)
RETURNS NUMERIC
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  -- Brzycki formula: 1RM = w × (36 / (37 - r))
  -- Guard: formula breaks above 36 reps (denominator ≤ 0)
  SELECT CASE
    WHEN reps >= 37 THEN weight_kg   -- at very high reps, treat as 1RM ≈ weight
    WHEN reps <= 0  THEN 0
    ELSE round((weight_kg * 36.0 / (37.0 - reps))::NUMERIC, 2)
  END;
$$;

COMMENT ON FUNCTION public.calc_1rm_brzycki IS
  'Estimates one-rep max using the Brzycki formula. Immutable — safe for indexes.';

-- ===========================================================================
-- 4. Upsert Personal Record on set log
-- ===========================================================================

CREATE OR REPLACE FUNCTION public.upsert_personal_record()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_id    UUID;
  _volume     NUMERIC;
  _1rm        NUMERIC;
  _existing   public.personal_records%ROWTYPE;
  _is_pr      BOOLEAN := false;
BEGIN
  -- Resolve owning user via session
  SELECT ws.user_id INTO _user_id
  FROM public.workout_sessions ws
  WHERE ws.id = NEW.session_id;

  IF _user_id IS NULL THEN
    RETURN NEW;
  END IF;

  _volume := NEW.weight_kg * NEW.reps_completed;
  _1rm    := public.calc_1rm_brzycki(NEW.weight_kg, NEW.reps_completed);

  -- Fetch existing PR (if any)
  SELECT * INTO _existing
  FROM public.personal_records
  WHERE user_id = _user_id AND exercise_id = NEW.exercise_id;

  IF NOT FOUND THEN
    -- First log for this exercise — always a PR
    INSERT INTO public.personal_records (
      user_id,
      exercise_id,
      best_weight_kg,
      best_reps,
      best_volume_kg,
      best_duration_secs,
      best_distance_m,
      estimated_1rm_kg,
      achieved_at,
      session_id,
      log_id
    ) VALUES (
      _user_id,
      NEW.exercise_id,
      NEW.weight_kg,
      NEW.reps_completed,
      _volume,
      NEW.duration_secs,
      NEW.distance_m,
      _1rm,
      now(),
      NEW.session_id,
      NEW.id
    );
    _is_pr := true;

  ELSIF _volume > _existing.best_volume_kg
     OR NEW.weight_kg > _existing.best_weight_kg
     OR (_1rm IS NOT NULL AND _1rm > COALESCE(_existing.estimated_1rm_kg, 0)) THEN

    -- New PR detected — update record
    UPDATE public.personal_records SET
      best_weight_kg    = GREATEST(best_weight_kg,    NEW.weight_kg),
      best_reps         = GREATEST(best_reps,         NEW.reps_completed),
      best_volume_kg    = GREATEST(best_volume_kg,    _volume),
      best_duration_secs= GREATEST(COALESCE(best_duration_secs, 0), COALESCE(NEW.duration_secs, 0)),
      best_distance_m   = GREATEST(COALESCE(best_distance_m, 0),    COALESCE(NEW.distance_m, 0)),
      estimated_1rm_kg  = GREATEST(COALESCE(estimated_1rm_kg, 0),   COALESCE(_1rm, 0)),
      achieved_at       = now(),
      session_id        = NEW.session_id,
      log_id            = NEW.id
    WHERE user_id = _user_id AND exercise_id = NEW.exercise_id;
    _is_pr := true;
  END IF;

  -- Flag the set row itself
  IF _is_pr THEN
    NEW.is_personal_record := true;
  END IF;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.upsert_personal_record IS
  'Fires BEFORE INSERT on workout_logs — upserts personal_records and flags is_personal_record.';

CREATE TRIGGER trg_upsert_personal_record
  BEFORE INSERT ON public.workout_logs
  FOR EACH ROW
  WHEN (NEW.reps_completed > 0)
  EXECUTE FUNCTION public.upsert_personal_record();

-- ===========================================================================
-- 5. Denormalize Session Volume Stats on set log change
-- ===========================================================================

CREATE OR REPLACE FUNCTION public.update_session_stats()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _session_id UUID;
BEGIN
  _session_id := COALESCE(NEW.session_id, OLD.session_id);

  UPDATE public.workout_sessions SET
    total_volume_kg       = (
      SELECT COALESCE(SUM(wl.weight_kg * wl.reps_completed), 0)
      FROM public.workout_logs wl
      WHERE wl.session_id = _session_id
    ),
    total_sets_completed  = (
      SELECT COUNT(*)
      FROM public.workout_logs wl
      WHERE wl.session_id = _session_id
    ),
    total_reps_completed  = (
      SELECT COALESCE(SUM(wl.reps_completed), 0)
      FROM public.workout_logs wl
      WHERE wl.session_id = _session_id
    )
  WHERE id = _session_id;

  RETURN COALESCE(NEW, OLD);
END;
$$;

COMMENT ON FUNCTION public.update_session_stats IS
  'Recalculates denormalized session volume/set/rep totals whenever a workout_log row changes.';

CREATE TRIGGER trg_update_session_stats_insert
  AFTER INSERT ON public.workout_logs
  FOR EACH ROW EXECUTE FUNCTION public.update_session_stats();

CREATE TRIGGER trg_update_session_stats_update
  AFTER UPDATE ON public.workout_logs
  FOR EACH ROW EXECUTE FUNCTION public.update_session_stats();

CREATE TRIGGER trg_update_session_stats_delete
  AFTER DELETE ON public.workout_logs
  FOR EACH ROW EXECUTE FUNCTION public.update_session_stats();

-- ===========================================================================
-- 6. Streak Recalculation on Session Completion
-- ===========================================================================

CREATE OR REPLACE FUNCTION public.recalculate_streak()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _last_workout DATE;
  _today        DATE := CURRENT_DATE;
  _current      INTEGER;
  _longest      INTEGER;
BEGIN
  -- Only fire when a session transitions to 'completed'
  IF NEW.status <> 'completed' OR
     (TG_OP = 'UPDATE' AND OLD.status = 'completed') THEN
    RETURN NEW;
  END IF;

  -- Fetch current streak info
  SELECT current_streak_days, longest_streak_days, last_workout_date
  INTO _current, _longest, _last_workout
  FROM public.profiles
  WHERE id = NEW.user_id;

  IF _last_workout IS NULL THEN
    -- First ever workout
    _current := 1;

  ELSIF _last_workout = _today THEN
    -- Already counted today — no change
    RETURN NEW;

  ELSIF _last_workout = _today - INTERVAL '1 day' THEN
    -- Consecutive day — extend streak
    _current := _current + 1;

  ELSE
    -- Streak broken
    _current := 1;
  END IF;

  _longest := GREATEST(_longest, _current);

  UPDATE public.profiles SET
    current_streak_days = _current,
    longest_streak_days = _longest,
    last_workout_date   = _today
  WHERE id = NEW.user_id;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.recalculate_streak IS
  'Updates current_streak_days and longest_streak_days when a session is marked completed.';

CREATE TRIGGER trg_recalculate_streak
  AFTER INSERT OR UPDATE OF status ON public.workout_sessions
  FOR EACH ROW EXECUTE FUNCTION public.recalculate_streak();

-- ===========================================================================
-- 7. Award XP to Profile on session completion
-- ===========================================================================

CREATE OR REPLACE FUNCTION public.award_session_xp()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _xp INTEGER;
BEGIN
  -- Only award XP on first completion
  IF NEW.status <> 'completed' OR
     (TG_OP = 'UPDATE' AND OLD.status = 'completed') THEN
    RETURN NEW;
  END IF;

  -- Base XP: 50 per session + 1 per completed set + 10 per 100kg volume
  _xp := 50
       + (NEW.total_sets_completed * 1)
       + ((NEW.total_volume_kg / 100)::INTEGER * 10);

  UPDATE public.profiles SET
    total_xp = total_xp + _xp
  WHERE id = NEW.user_id;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.award_session_xp IS
  'Awards XP to the user profile when a workout session is completed.';

CREATE TRIGGER trg_award_session_xp
  AFTER INSERT OR UPDATE OF status ON public.workout_sessions
  FOR EACH ROW EXECUTE FUNCTION public.award_session_xp();

-- ===========================================================================
-- 8. Utility Views
-- ===========================================================================

-- Daily nutrition summary per user
CREATE OR REPLACE VIEW public.v_daily_nutrition AS
  SELECT
    user_id,
    logged_date,
    SUM(calories)   AS total_calories,
    SUM(protein_g)  AS total_protein_g,
    SUM(carbs_g)    AS total_carbs_g,
    SUM(fat_g)      AS total_fat_g,
    SUM(fiber_g)    AS total_fiber_g,
    SUM(sodium_mg)  AS total_sodium_mg,
    COUNT(*)        AS entry_count
  FROM public.nutrition_logs
  WHERE deleted_at IS NULL
  GROUP BY user_id, logged_date;

COMMENT ON VIEW public.v_daily_nutrition IS
  'Aggregated daily macro totals per user — powered by nutrition_logs.';

-- Weekly workout summary per user
CREATE OR REPLACE VIEW public.v_weekly_workout_summary AS
  SELECT
    user_id,
    date_trunc('week', started_at)::DATE AS week_start,
    COUNT(*)                              AS sessions_count,
    SUM(total_volume_kg)                  AS total_volume_kg,
    SUM(duration_minutes)                 AS total_minutes,
    SUM(calories_burned)                  AS total_calories,
    AVG(perceived_difficulty)             AS avg_difficulty
  FROM public.workout_sessions
  WHERE status = 'completed' AND deleted_at IS NULL
  GROUP BY user_id, date_trunc('week', started_at);

COMMENT ON VIEW public.v_weekly_workout_summary IS
  'Aggregated weekly training volume and session counts per user.';

-- Current active plan for each user
CREATE OR REPLACE VIEW public.v_active_plans AS
  SELECT
    wp.*,
    p.username,
    p.display_name
  FROM public.workout_plans wp
  JOIN public.profiles p ON p.id = wp.created_by
  WHERE wp.is_active = true
    AND wp.deleted_at IS NULL
    AND p.deleted_at IS NULL;

COMMENT ON VIEW public.v_active_plans IS
  'Currently active workout plan per user with profile info joined.';
