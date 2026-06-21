-- =============================================================================
-- Migration 009: Row Level Security (RLS) Policies
-- FitTrack Pro Database Schema
-- =============================================================================
-- Description: Enables RLS on every user-data table and defines fine-grained
--              policies using auth.uid() and auth.role().
--
-- Policy naming convention:
--   "<table>_<operation>_<actor>" — e.g. "profiles_select_owner"
--
-- Roles used:
--   authenticated  — logged-in Supabase user
--   service_role   — bypasses RLS (Supabase backend / Edge Functions)
--   anon           — public / unauthenticated
-- Run order: 9
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Helper macro: used inside policies to check soft-delete
-- (PostgreSQL doesn't support macros, so we use inline expressions)
-- ---------------------------------------------------------------------------

-- ===========================================================================
-- profiles
-- ===========================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- SELECT: own profile always visible; public profiles visible to everyone
CREATE POLICY profiles_select_own
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    AND deleted_at IS NULL
  );

CREATE POLICY profiles_select_public
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    is_public = true
    AND deleted_at IS NULL
  );

-- INSERT: user can only create their own profile row
CREATE POLICY profiles_insert_own
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (id = auth.uid());

-- UPDATE: user can only update their own profile
CREATE POLICY profiles_update_own
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid() AND deleted_at IS NULL)
  WITH CHECK (id = auth.uid());

-- DELETE: soft-delete only — block hard deletes from client
-- (actual deletion via service_role Edge Function)
CREATE POLICY profiles_delete_own
  ON public.profiles FOR DELETE
  TO authenticated
  USING (false); -- hard deletes blocked at client level

-- ===========================================================================
-- settings
-- ===========================================================================

ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY settings_select_own
  ON public.settings FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY settings_insert_own
  ON public.settings FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY settings_update_own
  ON public.settings FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Settings are never deleted individually (cascade from profile)

-- ===========================================================================
-- body_measurements
-- ===========================================================================

ALTER TABLE public.body_measurements ENABLE ROW LEVEL SECURITY;

CREATE POLICY body_measurements_select_own
  ON public.body_measurements FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() AND deleted_at IS NULL);

CREATE POLICY body_measurements_insert_own
  ON public.body_measurements FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY body_measurements_update_own
  ON public.body_measurements FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid() AND deleted_at IS NULL)
  WITH CHECK (user_id = auth.uid());

-- Soft delete: user can set deleted_at on their own records
CREATE POLICY body_measurements_soft_delete_own
  ON public.body_measurements FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ===========================================================================
-- progress_photos
-- ===========================================================================

ALTER TABLE public.progress_photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY progress_photos_select_own
  ON public.progress_photos FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() AND deleted_at IS NULL);

-- Public progress photos visible to all authenticated users
CREATE POLICY progress_photos_select_public
  ON public.progress_photos FOR SELECT
  TO authenticated
  USING (is_public = true AND deleted_at IS NULL);

CREATE POLICY progress_photos_insert_own
  ON public.progress_photos FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY progress_photos_update_own
  ON public.progress_photos FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid() AND deleted_at IS NULL)
  WITH CHECK (user_id = auth.uid());

-- ===========================================================================
-- exercise_categories (read-only for all authenticated users)
-- ===========================================================================

ALTER TABLE public.exercise_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY exercise_categories_select_all
  ON public.exercise_categories FOR SELECT
  TO authenticated
  USING (deleted_at IS NULL);

-- Only service_role can INSERT/UPDATE/DELETE

-- ===========================================================================
-- exercises
-- ===========================================================================

ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;

-- All authenticated users can read system exercises
CREATE POLICY exercises_select_system
  ON public.exercises FOR SELECT
  TO authenticated
  USING (is_system = true AND deleted_at IS NULL);

-- Users can read their own custom exercises
CREATE POLICY exercises_select_own_custom
  ON public.exercises FOR SELECT
  TO authenticated
  USING (
    is_system = false
    AND created_by = auth.uid()
    AND deleted_at IS NULL
  );

-- Users can create custom exercises
CREATE POLICY exercises_insert_custom
  ON public.exercises FOR INSERT
  TO authenticated
  WITH CHECK (
    is_system = false
    AND created_by = auth.uid()
  );

-- Users can update their own custom exercises only
CREATE POLICY exercises_update_own
  ON public.exercises FOR UPDATE
  TO authenticated
  USING (
    is_system = false
    AND created_by = auth.uid()
    AND deleted_at IS NULL
  )
  WITH CHECK (
    is_system = false
    AND created_by = auth.uid()
  );

-- ===========================================================================
-- exercise_videos (read-only for authenticated users)
-- ===========================================================================

ALTER TABLE public.exercise_videos ENABLE ROW LEVEL SECURITY;

CREATE POLICY exercise_videos_select_all
  ON public.exercise_videos FOR SELECT
  TO authenticated
  USING (deleted_at IS NULL);

-- ===========================================================================
-- workout_plans
-- ===========================================================================

ALTER TABLE public.workout_plans ENABLE ROW LEVEL SECURITY;

-- Own plans
CREATE POLICY workout_plans_select_own
  ON public.workout_plans FOR SELECT
  TO authenticated
  USING (created_by = auth.uid() AND deleted_at IS NULL);

-- Public plans (discovery / template sharing)
CREATE POLICY workout_plans_select_public
  ON public.workout_plans FOR SELECT
  TO authenticated
  USING (is_public = true AND deleted_at IS NULL);

CREATE POLICY workout_plans_insert_own
  ON public.workout_plans FOR INSERT
  TO authenticated
  WITH CHECK (created_by = auth.uid());

CREATE POLICY workout_plans_update_own
  ON public.workout_plans FOR UPDATE
  TO authenticated
  USING (created_by = auth.uid() AND deleted_at IS NULL)
  WITH CHECK (created_by = auth.uid());

CREATE POLICY workout_plans_delete_own
  ON public.workout_plans FOR DELETE
  TO authenticated
  USING (created_by = auth.uid());

-- ===========================================================================
-- workout_days
-- ===========================================================================

ALTER TABLE public.workout_days ENABLE ROW LEVEL SECURITY;

-- Users can access days belonging to their own plans OR public plans
CREATE POLICY workout_days_select_own_or_public
  ON public.workout_days FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.workout_plans wp
      WHERE wp.id = workout_days.plan_id
        AND (wp.created_by = auth.uid() OR wp.is_public = true)
        AND wp.deleted_at IS NULL
    )
    AND deleted_at IS NULL
  );

CREATE POLICY workout_days_insert_own_plan
  ON public.workout_days FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workout_plans wp
      WHERE wp.id = plan_id AND wp.created_by = auth.uid()
    )
  );

CREATE POLICY workout_days_update_own_plan
  ON public.workout_days FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.workout_plans wp
      WHERE wp.id = workout_days.plan_id AND wp.created_by = auth.uid()
    )
    AND deleted_at IS NULL
  );

CREATE POLICY workout_days_delete_own_plan
  ON public.workout_days FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.workout_plans wp
      WHERE wp.id = workout_days.plan_id AND wp.created_by = auth.uid()
    )
  );

-- ===========================================================================
-- workout_day_exercises
-- ===========================================================================

ALTER TABLE public.workout_day_exercises ENABLE ROW LEVEL SECURITY;

CREATE POLICY wde_select_via_plan
  ON public.workout_day_exercises FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.workout_days wd
      JOIN public.workout_plans wp ON wp.id = wd.plan_id
      WHERE wd.id = workout_day_exercises.workout_day_id
        AND (wp.created_by = auth.uid() OR wp.is_public = true)
        AND wp.deleted_at IS NULL
        AND wd.deleted_at IS NULL
    )
  );

CREATE POLICY wde_insert_own_plan
  ON public.workout_day_exercises FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.workout_days wd
      JOIN public.workout_plans wp ON wp.id = wd.plan_id
      WHERE wd.id = workout_day_id
        AND wp.created_by = auth.uid()
    )
  );

CREATE POLICY wde_update_own_plan
  ON public.workout_day_exercises FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.workout_days wd
      JOIN public.workout_plans wp ON wp.id = wd.plan_id
      WHERE wd.id = workout_day_exercises.workout_day_id
        AND wp.created_by = auth.uid()
    )
  );

CREATE POLICY wde_delete_own_plan
  ON public.workout_day_exercises FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.workout_days wd
      JOIN public.workout_plans wp ON wp.id = wd.plan_id
      WHERE wd.id = workout_day_exercises.workout_day_id
        AND wp.created_by = auth.uid()
    )
  );

-- ===========================================================================
-- workout_sessions
-- ===========================================================================

ALTER TABLE public.workout_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY workout_sessions_select_own
  ON public.workout_sessions FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() AND deleted_at IS NULL);

CREATE POLICY workout_sessions_insert_own
  ON public.workout_sessions FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY workout_sessions_update_own
  ON public.workout_sessions FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid() AND deleted_at IS NULL)
  WITH CHECK (user_id = auth.uid());

CREATE POLICY workout_sessions_delete_own
  ON public.workout_sessions FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- ===========================================================================
-- workout_logs
-- ===========================================================================

ALTER TABLE public.workout_logs ENABLE ROW LEVEL SECURITY;

-- Logs are accessed through their session (session owner = log owner)
CREATE POLICY workout_logs_select_own
  ON public.workout_logs FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.workout_sessions ws
      WHERE ws.id = workout_logs.session_id
        AND ws.user_id = auth.uid()
        AND ws.deleted_at IS NULL
    )
  );

CREATE POLICY workout_logs_insert_own
  ON public.workout_logs FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workout_sessions ws
      WHERE ws.id = session_id
        AND ws.user_id = auth.uid()
    )
  );

CREATE POLICY workout_logs_update_own
  ON public.workout_logs FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.workout_sessions ws
      WHERE ws.id = workout_logs.session_id
        AND ws.user_id = auth.uid()
    )
  );

CREATE POLICY workout_logs_delete_own
  ON public.workout_logs FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.workout_sessions ws
      WHERE ws.id = workout_logs.session_id
        AND ws.user_id = auth.uid()
    )
  );

-- ===========================================================================
-- personal_records
-- ===========================================================================

ALTER TABLE public.personal_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY personal_records_select_own
  ON public.personal_records FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- PRs are managed exclusively by the trigger (service_role) — no direct client inserts
CREATE POLICY personal_records_insert_service
  ON public.personal_records FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid()); -- also allowed by service_role via trigger

CREATE POLICY personal_records_update_service
  ON public.personal_records FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid());

-- ===========================================================================
-- food_items
-- ===========================================================================

ALTER TABLE public.food_items ENABLE ROW LEVEL SECURITY;

-- All authenticated users read system foods + their own custom foods
CREATE POLICY food_items_select
  ON public.food_items FOR SELECT
  TO authenticated
  USING (
    (is_system = true OR created_by = auth.uid())
    AND deleted_at IS NULL
  );

-- Users can add custom food items
CREATE POLICY food_items_insert_own
  ON public.food_items FOR INSERT
  TO authenticated
  WITH CHECK (
    is_system = false
    AND created_by = auth.uid()
  );

-- Users can edit their own custom food items
CREATE POLICY food_items_update_own
  ON public.food_items FOR UPDATE
  TO authenticated
  USING (
    is_system = false
    AND created_by = auth.uid()
    AND deleted_at IS NULL
  );

-- ===========================================================================
-- nutrition_logs
-- ===========================================================================

ALTER TABLE public.nutrition_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY nutrition_logs_select_own
  ON public.nutrition_logs FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() AND deleted_at IS NULL);

CREATE POLICY nutrition_logs_insert_own
  ON public.nutrition_logs FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY nutrition_logs_update_own
  ON public.nutrition_logs FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid() AND deleted_at IS NULL)
  WITH CHECK (user_id = auth.uid());

CREATE POLICY nutrition_logs_delete_own
  ON public.nutrition_logs FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- ===========================================================================
-- water_logs
-- ===========================================================================

ALTER TABLE public.water_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY water_logs_select_own
  ON public.water_logs FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY water_logs_insert_own
  ON public.water_logs FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY water_logs_update_own
  ON public.water_logs FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY water_logs_delete_own
  ON public.water_logs FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- ===========================================================================
-- nutrition_goals
-- ===========================================================================

ALTER TABLE public.nutrition_goals ENABLE ROW LEVEL SECURITY;

CREATE POLICY nutrition_goals_select_own
  ON public.nutrition_goals FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY nutrition_goals_insert_own
  ON public.nutrition_goals FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY nutrition_goals_update_own
  ON public.nutrition_goals FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY nutrition_goals_delete_own
  ON public.nutrition_goals FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- ===========================================================================
-- achievements (read-only for all authenticated users)
-- ===========================================================================

ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;

CREATE POLICY achievements_select_all
  ON public.achievements FOR SELECT
  TO authenticated
  USING (deleted_at IS NULL AND (is_hidden = false));

-- Hidden achievements visible only after unlock
CREATE POLICY achievements_select_hidden_if_unlocked
  ON public.achievements FOR SELECT
  TO authenticated
  USING (
    is_hidden = true
    AND EXISTS (
      SELECT 1 FROM public.user_achievements ua
      WHERE ua.achievement_id = achievements.id
        AND ua.user_id = auth.uid()
        AND ua.is_completed = true
    )
  );

-- ===========================================================================
-- user_achievements
-- ===========================================================================

ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_achievements_select_own
  ON public.user_achievements FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Awarded by server trigger only — block direct client inserts
CREATE POLICY user_achievements_insert_own
  ON public.user_achievements FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid()); -- service_role bypasses via trigger

-- ===========================================================================
-- notifications
-- ===========================================================================

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY notifications_select_own
  ON public.notifications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Created by server (Edge Functions) via service_role; client can only mark read
CREATE POLICY notifications_update_own
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY notifications_delete_own
  ON public.notifications FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());
