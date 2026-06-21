-- =============================================================================
-- Migration 001: Extensions & Custom Types
-- FitTrack Pro Database Schema
-- =============================================================================
-- Description: Enables required PostgreSQL extensions and creates all
--              custom ENUM types used across the schema.
-- Run order: 1 (must be first)
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------

-- UUID generation (preferred: gen_random_uuid())
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- UUID functions (uuid_generate_v4 alias support)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Full-text search acceleration
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- Case-insensitive text type
CREATE EXTENSION IF NOT EXISTS "citext";

-- ---------------------------------------------------------------------------
-- ENUM Types
-- ---------------------------------------------------------------------------

-- User / Profile
CREATE TYPE public.gender_type AS ENUM (
  'male',
  'female',
  'non_binary',
  'prefer_not_to_say'
);

CREATE TYPE public.fitness_goal_type AS ENUM (
  'weight_loss',
  'muscle_gain',
  'strength',
  'endurance',
  'flexibility',
  'general_fitness',
  'sport_specific',
  'rehabilitation'
);

CREATE TYPE public.activity_level_type AS ENUM (
  'sedentary',       -- little or no exercise
  'lightly_active',  -- light exercise 1-3 days/week
  'moderately_active',-- moderate exercise 3-5 days/week
  'very_active',     -- hard exercise 6-7 days/week
  'extra_active'     -- very hard exercise, physical job
);

CREATE TYPE public.unit_system_type AS ENUM (
  'metric',
  'imperial'
);

-- Exercise / Workout
CREATE TYPE public.difficulty_level_type AS ENUM (
  'beginner',
  'intermediate',
  'advanced',
  'elite'
);

CREATE TYPE public.equipment_type AS ENUM (
  'barbell',
  'dumbbell',
  'machine',
  'cable',
  'kettlebell',
  'resistance_band',
  'pull_up_bar',
  'bench',
  'rings',
  'trx',
  'foam_roller',
  'medicine_ball',
  'battle_rope',
  'sled',
  'bodyweight',
  'other'
);

CREATE TYPE public.muscle_group_type AS ENUM (
  'chest',
  'upper_back',
  'lower_back',
  'lats',
  'shoulders',
  'front_deltoids',
  'rear_deltoids',
  'biceps',
  'triceps',
  'forearms',
  'core',
  'obliques',
  'glutes',
  'hip_flexors',
  'quadriceps',
  'hamstrings',
  'calves',
  'neck',
  'full_body',
  'cardio'
);

CREATE TYPE public.workout_day_type AS ENUM (
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
  'any'   -- flexible/push-pull-legs style
);

CREATE TYPE public.plan_category_type AS ENUM (
  'strength',
  'hypertrophy',
  'powerlifting',
  'crossfit',
  'hiit',
  'cardio',
  'yoga',
  'pilates',
  'calisthenics',
  'custom'
);

-- Session / Logging
CREATE TYPE public.session_status_type AS ENUM (
  'in_progress',
  'completed',
  'cancelled',
  'paused'
);

CREATE TYPE public.set_type_enum AS ENUM (
  'normal',
  'warmup',
  'drop_set',
  'failure',
  'superset',
  'amrap'          -- as many reps as possible
);

-- Nutrition
CREATE TYPE public.meal_type AS ENUM (
  'breakfast',
  'morning_snack',
  'lunch',
  'afternoon_snack',
  'dinner',
  'evening_snack',
  'pre_workout',
  'post_workout',
  'other'
);

-- Achievements
CREATE TYPE public.achievement_category_type AS ENUM (
  'workout_count',
  'streak',
  'weight_lifted',
  'distance_covered',
  'personal_record',
  'nutrition',
  'consistency',
  'social',
  'special'
);

-- Notifications
CREATE TYPE public.notification_type AS ENUM (
  'workout_reminder',
  'achievement_unlocked',
  'streak_alert',
  'nutrition_reminder',
  'personal_record',
  'plan_completion',
  'system_announcement',
  'social'
);

-- Photo progress
CREATE TYPE public.photo_angle_type AS ENUM (
  'front',
  'back',
  'left_side',
  'right_side',
  'other'
);
