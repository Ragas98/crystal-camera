-- =============================================================================
-- Migration 008: Performance Indexes
-- FitTrack Pro Database Schema
-- =============================================================================
-- Description: All B-tree, GIN (JSONB / array), and trigram indexes for
--              every table. Grouped by table for maintainability.
-- Run order: 8 (after all tables exist)
-- =============================================================================

-- ===========================================================================
-- profiles
-- ===========================================================================

-- Username lookup (case-insensitive via CITEXT)
CREATE INDEX idx_profiles_username
  ON public.profiles (username);

-- Country-based queries / leaderboard filtering
CREATE INDEX idx_profiles_country
  ON public.profiles (country_code)
  WHERE deleted_at IS NULL;

-- Public profile discovery
CREATE INDEX idx_profiles_public
  ON public.profiles (is_public)
  WHERE is_public = true AND deleted_at IS NULL;

-- XP leaderboard
CREATE INDEX idx_profiles_xp_desc
  ON public.profiles (total_xp DESC NULLS LAST)
  WHERE deleted_at IS NULL;

-- Streak leaderboard
CREATE INDEX idx_profiles_streak_desc
  ON public.profiles (current_streak_days DESC NULLS LAST)
  WHERE deleted_at IS NULL;

-- Soft-delete filter (used by RLS policies)
CREATE INDEX idx_profiles_deleted_at
  ON public.profiles (deleted_at)
  WHERE deleted_at IS NOT NULL;

-- ===========================================================================
-- settings
-- ===========================================================================

CREATE UNIQUE INDEX idx_settings_user_id
  ON public.settings (user_id);

-- ===========================================================================
-- body_measurements
-- ===========================================================================

-- Time-series queries: all measurements for a user ordered by date
CREATE INDEX idx_body_measurements_user_date
  ON public.body_measurements (user_id, measured_at DESC)
  WHERE deleted_at IS NULL;

-- Latest measurement per user (covers profile dashboard)
CREATE INDEX idx_body_measurements_user_latest
  ON public.body_measurements (user_id, measured_at DESC NULLS LAST)
  WHERE deleted_at IS NULL;

-- ===========================================================================
-- progress_photos
-- ===========================================================================

CREATE INDEX idx_progress_photos_user_date
  ON public.progress_photos (user_id, taken_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX idx_progress_photos_angle
  ON public.progress_photos (user_id, angle, taken_at DESC)
  WHERE deleted_at IS NULL;

-- ===========================================================================
-- exercise_categories
-- ===========================================================================

CREATE INDEX idx_exercise_categories_slug
  ON public.exercise_categories (slug);

CREATE INDEX idx_exercise_categories_order
  ON public.exercise_categories (display_order ASC)
  WHERE deleted_at IS NULL;

-- ===========================================================================
-- exercises
-- ===========================================================================

-- Category filter (most common query)
CREATE INDEX idx_exercises_category
  ON public.exercises (category_id)
  WHERE deleted_at IS NULL;

-- Slug lookup
CREATE INDEX idx_exercises_slug
  ON public.exercises (slug);

-- Difficulty filter
CREATE INDEX idx_exercises_difficulty
  ON public.exercises (difficulty)
  WHERE deleted_at IS NULL;

-- Primary muscle filter
CREATE INDEX idx_exercises_primary_muscle
  ON public.exercises (primary_muscle)
  WHERE deleted_at IS NULL;

-- Full-text search on exercise name (trigram for LIKE/ILIKE queries)
CREATE INDEX idx_exercises_name_trgm
  ON public.exercises USING gin (name gin_trgm_ops);

-- Equipment array search (GIN for @> containment operator)
CREATE INDEX idx_exercises_equipment_gin
  ON public.exercises USING gin (equipment);

-- Secondary muscles array search
CREATE INDEX idx_exercises_secondary_muscles_gin
  ON public.exercises USING gin (secondary_muscles);

-- System vs user-created split
CREATE INDEX idx_exercises_is_system
  ON public.exercises (is_system, created_by)
  WHERE deleted_at IS NULL;

-- ===========================================================================
-- exercise_videos
-- ===========================================================================

CREATE INDEX idx_exercise_videos_exercise
  ON public.exercise_videos (exercise_id)
  WHERE deleted_at IS NULL;

CREATE INDEX idx_exercise_videos_primary
  ON public.exercise_videos (exercise_id, is_primary)
  WHERE is_primary = true AND deleted_at IS NULL;

-- ===========================================================================
-- workout_plans
-- ===========================================================================

-- User's own plans (most common query)
CREATE INDEX idx_workout_plans_created_by
  ON public.workout_plans (created_by, updated_at DESC)
  WHERE deleted_at IS NULL;

-- Public plan discovery
CREATE INDEX idx_workout_plans_public
  ON public.workout_plans (is_public, clone_count DESC)
  WHERE is_public = true AND deleted_at IS NULL;

-- Featured plans
CREATE INDEX idx_workout_plans_featured
  ON public.workout_plans (is_featured, display_order ASC)
  WHERE is_featured = true AND deleted_at IS NULL;

-- Active plan per user (should be at most one)
CREATE INDEX idx_workout_plans_active
  ON public.workout_plans (created_by)
  WHERE is_active = true AND deleted_at IS NULL;

-- Template clone tree
CREATE INDEX idx_workout_plans_cloned_from
  ON public.workout_plans (cloned_from)
  WHERE cloned_from IS NOT NULL;

-- Full-text search
CREATE INDEX idx_workout_plans_name_trgm
  ON public.workout_plans USING gin (name gin_trgm_ops);

-- ===========================================================================
-- workout_days
-- ===========================================================================

CREATE INDEX idx_workout_days_plan
  ON public.workout_days (plan_id, week_number, display_order)
  WHERE deleted_at IS NULL;

CREATE INDEX idx_workout_days_day_of_week
  ON public.workout_days (plan_id, day_of_week)
  WHERE deleted_at IS NULL;

-- ===========================================================================
-- workout_day_exercises
-- ===========================================================================

CREATE INDEX idx_wde_workout_day
  ON public.workout_day_exercises (workout_day_id, display_order);

CREATE INDEX idx_wde_exercise
  ON public.workout_day_exercises (exercise_id);

-- Superset grouping queries
CREATE INDEX idx_wde_superset
  ON public.workout_day_exercises (workout_day_id, superset_group)
  WHERE superset_group IS NOT NULL;

-- ===========================================================================
-- workout_sessions
-- ===========================================================================

-- User's session history — most frequent query
CREATE INDEX idx_workout_sessions_user_date
  ON public.workout_sessions (user_id, started_at DESC)
  WHERE deleted_at IS NULL;

-- Status filter (find incomplete sessions)
CREATE INDEX idx_workout_sessions_in_progress
  ON public.workout_sessions (user_id, status)
  WHERE status = 'in_progress' AND deleted_at IS NULL;

-- Plan-based session history
CREATE INDEX idx_workout_sessions_plan
  ON public.workout_sessions (plan_id, started_at DESC)
  WHERE plan_id IS NOT NULL AND deleted_at IS NULL;

-- Date range aggregations (weekly/monthly stats)
CREATE INDEX idx_workout_sessions_started_at
  ON public.workout_sessions (user_id, started_at)
  WHERE deleted_at IS NULL;

-- Volume tracking over time
CREATE INDEX idx_workout_sessions_volume
  ON public.workout_sessions (user_id, total_volume_kg DESC)
  WHERE deleted_at IS NULL;

-- ===========================================================================
-- workout_logs
-- ===========================================================================

-- All sets for a session
CREATE INDEX idx_workout_logs_session
  ON public.workout_logs (session_id, display_order);

-- All logs for a specific exercise (progress graphs)
CREATE INDEX idx_workout_logs_exercise
  ON public.workout_logs (exercise_id);

-- Personal record lookups
CREATE INDEX idx_workout_logs_prs
  ON public.workout_logs (session_id, exercise_id)
  WHERE is_personal_record = true;

-- ===========================================================================
-- personal_records
-- ===========================================================================

-- Primary lookup: user + exercise → their PR
CREATE UNIQUE INDEX idx_personal_records_user_exercise
  ON public.personal_records (user_id, exercise_id);

-- Leaderboard: strongest lifters per exercise
CREATE INDEX idx_personal_records_exercise_weight
  ON public.personal_records (exercise_id, best_weight_kg DESC);

-- 1RM leaderboard
CREATE INDEX idx_personal_records_1rm
  ON public.personal_records (exercise_id, estimated_1rm_kg DESC NULLS LAST);

-- ===========================================================================
-- nutrition_logs
-- ===========================================================================

-- Daily food log for a user (dashboard / diary view)
CREATE INDEX idx_nutrition_logs_user_date
  ON public.nutrition_logs (user_id, logged_date DESC)
  WHERE deleted_at IS NULL;

-- Meal-type breakdown within a day
CREATE INDEX idx_nutrition_logs_user_date_meal
  ON public.nutrition_logs (user_id, logged_date, meal_type)
  WHERE deleted_at IS NULL;

-- Food item usage history
CREATE INDEX idx_nutrition_logs_food_item
  ON public.nutrition_logs (food_item_id)
  WHERE food_item_id IS NOT NULL;

-- ===========================================================================
-- food_items
-- ===========================================================================

-- Barcode scanner lookup
CREATE UNIQUE INDEX idx_food_items_barcode
  ON public.food_items (barcode)
  WHERE barcode IS NOT NULL;

-- Full-text search on food name
CREATE INDEX idx_food_items_name_trgm
  ON public.food_items USING gin (name gin_trgm_ops);

-- System vs user items
CREATE INDEX idx_food_items_is_system
  ON public.food_items (is_system)
  WHERE deleted_at IS NULL;

-- ===========================================================================
-- water_logs
-- ===========================================================================

CREATE INDEX idx_water_logs_user_date
  ON public.water_logs (user_id, logged_date DESC);

-- ===========================================================================
-- nutrition_goals
-- ===========================================================================

CREATE INDEX idx_nutrition_goals_user_effective
  ON public.nutrition_goals (user_id, effective_from DESC);

-- ===========================================================================
-- body_measurements (additional composite)
-- ===========================================================================

CREATE INDEX idx_body_measurements_source
  ON public.body_measurements (user_id, source)
  WHERE deleted_at IS NULL;

-- ===========================================================================
-- achievements
-- ===========================================================================

CREATE INDEX idx_achievements_category
  ON public.achievements (category)
  WHERE deleted_at IS NULL;

CREATE INDEX idx_achievements_tier
  ON public.achievements (tier, xp_reward DESC)
  WHERE deleted_at IS NULL;

-- Trigger config JSONB queries (e.g. find all achievements by metric type)
CREATE INDEX idx_achievements_trigger_config_gin
  ON public.achievements USING gin (trigger_config);

-- ===========================================================================
-- user_achievements
-- ===========================================================================

CREATE INDEX idx_user_achievements_user
  ON public.user_achievements (user_id, unlocked_at DESC);

CREATE INDEX idx_user_achievements_achievement
  ON public.user_achievements (achievement_id, unlocked_at DESC);

-- ===========================================================================
-- notifications
-- ===========================================================================

-- Unread inbox (primary query for the notification bell)
CREATE INDEX idx_notifications_user_unread
  ON public.notifications (user_id, created_at DESC)
  WHERE is_read = false;

-- All notifications for a user
CREATE INDEX idx_notifications_user_date
  ON public.notifications (user_id, created_at DESC);

-- Push queue: unsent scheduled notifications
CREATE INDEX idx_notifications_push_queue
  ON public.notifications (scheduled_for ASC)
  WHERE is_pushed = false AND scheduled_for IS NOT NULL;

-- Notification type filtering
CREATE INDEX idx_notifications_type
  ON public.notifications (user_id, type, created_at DESC);
