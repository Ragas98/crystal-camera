-- =============================================================================
-- Seed: Exercise Categories & Base Exercise Library
-- FitTrack Pro Database Schema
-- =============================================================================
-- Description: Populates the global exercise catalog with 9 categories and
--              a curated set of 30 foundational compound + isolation exercises.
-- Run after: All migrations (001–010)
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Exercise Categories
-- ---------------------------------------------------------------------------

INSERT INTO public.exercise_categories
  (id, name, slug, description, icon_name, color_hex, display_order)
VALUES
  ('cat-001', 'Chest',     'chest',     'Pectoral and chest movements',         'fitness-outline',    '#6366f1', 1),
  ('cat-002', 'Back',      'back',      'Lat, trap, and rhomboid movements',    'body-outline',       '#8b5cf6', 2),
  ('cat-003', 'Shoulders', 'shoulders', 'Deltoid and rotator cuff movements',   'expand-outline',     '#a855f7', 3),
  ('cat-004', 'Legs',      'legs',      'Quad, hamstring, glute movements',     'walk-outline',       '#ec4899', 4),
  ('cat-005', 'Biceps',    'biceps',    'Elbow flexor isolation',               'barbell-outline',    '#f59e0b', 5),
  ('cat-006', 'Triceps',   'triceps',   'Elbow extensor isolation',             'barbell-outline',    '#10b981', 6),
  ('cat-007', 'Core',      'core',      'Abdominal and oblique movements',      'ellipse-outline',    '#06b6d4', 7),
  ('cat-008', 'Cardio',    'cardio',    'Aerobic and conditioning exercises',   'heart-outline',      '#f43f5e', 8),
  ('cat-009', 'Full Body', 'full-body', 'Compound movements targeting all groups','flame-outline',    '#fb923c', 9);

-- ---------------------------------------------------------------------------
-- Exercises — Chest
-- ---------------------------------------------------------------------------

INSERT INTO public.exercises
  (id, category_id, name, slug, difficulty, equipment, primary_muscle,
   secondary_muscles, is_compound, tracks_weight, tracks_reps, instructions, is_system)
VALUES
  ('ex-c001', 'cat-001', 'Barbell Bench Press', 'barbell-bench-press',
   'intermediate', ARRAY['barbell','bench']::public.equipment_type[], 'chest',
   ARRAY['triceps','front_deltoids']::public.muscle_group_type[], true, true, true,
   ARRAY[
     'Lie flat on the bench with feet firmly on the floor.',
     'Grip the barbell slightly wider than shoulder width.',
     'Unrack and hold the bar directly above your chest.',
     'Lower the bar slowly to mid-chest, keeping elbows at ~75°.',
     'Drive the bar back up explosively until arms lock out.'
   ], true),

  ('ex-c002', 'cat-001', 'Incline Dumbbell Press', 'incline-dumbbell-press',
   'intermediate', ARRAY['dumbbell','bench']::public.equipment_type[], 'chest',
   ARRAY['front_deltoids','triceps']::public.muscle_group_type[], true, true, true,
   ARRAY[
     'Set bench to 30-45° incline.',
     'Hold dumbbells at chest level, palms facing forward.',
     'Press upward and slightly inward until arms extend.',
     'Lower slowly back to chest level.'
   ], true),

  ('ex-c003', 'cat-001', 'Cable Chest Fly', 'cable-chest-fly',
   'beginner', ARRAY['cable']::public.equipment_type[], 'chest',
   ARRAY['front_deltoids']::public.muscle_group_type[], false, true, true,
   ARRAY[
     'Set pulleys to chest height on a cable machine.',
     'Stand in the centre, arms extended sideways holding handles.',
     'Bring hands together in front of chest in a hugging motion.',
     'Slowly return to start, maintaining a slight elbow bend.'
   ], true),

  ('ex-c004', 'cat-001', 'Push-Up', 'push-up',
   'beginner', ARRAY['bodyweight']::public.equipment_type[], 'chest',
   ARRAY['triceps','front_deltoids','core']::public.muscle_group_type[], true, false, true,
   ARRAY[
     'Start in high plank: hands under shoulders, body straight.',
     'Lower chest to within 2cm of the floor.',
     'Push explosively back to starting position.',
     'Keep core braced throughout the movement.'
   ], true);

-- ---------------------------------------------------------------------------
-- Exercises — Back
-- ---------------------------------------------------------------------------

INSERT INTO public.exercises
  (id, category_id, name, slug, difficulty, equipment, primary_muscle,
   secondary_muscles, is_compound, tracks_weight, tracks_reps, instructions, is_system)
VALUES
  ('ex-b001', 'cat-002', 'Barbell Deadlift', 'barbell-deadlift',
   'advanced', ARRAY['barbell']::public.equipment_type[], 'lower_back',
   ARRAY['hamstrings','glutes','upper_back','forearms']::public.muscle_group_type[], true, true, true,
   ARRAY[
     'Stand mid-foot under barbell, feet hip-width apart.',
     'Hinge at hips to grip barbell, hands outside shins.',
     'Flat back, chest up, lats engaged — take a big breath.',
     'Drive through heels, extending hips and knees simultaneously.',
     'Lock out hips and knees at the top, then lower under control.'
   ], true),

  ('ex-b002', 'cat-002', 'Pull-Up', 'pull-up',
   'intermediate', ARRAY['pull_up_bar']::public.equipment_type[], 'lats',
   ARRAY['biceps','rear_deltoids','upper_back']::public.muscle_group_type[], true, false, true,
   ARRAY[
     'Hang from bar with overhand grip, slightly wider than shoulders.',
     'Retract shoulder blades and drive elbows down to lift body.',
     'Pull until chin clears the bar.',
     'Lower slowly to full hang before repeating.'
   ], true),

  ('ex-b003', 'cat-002', 'Bent-Over Barbell Row', 'bent-over-barbell-row',
   'intermediate', ARRAY['barbell']::public.equipment_type[], 'upper_back',
   ARRAY['lats','biceps','rear_deltoids']::public.muscle_group_type[], true, true, true,
   ARRAY[
     'Hinge forward until torso is ~45°, knees soft.',
     'Hold barbell with overhand grip, arms hanging straight down.',
     'Pull bar to lower ribcage, leading with elbows.',
     'Squeeze shoulder blades at the top, then lower under control.'
   ], true),

  ('ex-b004', 'cat-002', 'Lat Pulldown', 'lat-pulldown',
   'beginner', ARRAY['cable','machine']::public.equipment_type[], 'lats',
   ARRAY['biceps','upper_back']::public.muscle_group_type[], true, true, true,
   ARRAY[
     'Sit at cable pulldown machine, secure thighs under pads.',
     'Grasp bar wider than shoulder width with overhand grip.',
     'Pull bar to upper chest, driving elbows toward your hips.',
     'Return bar slowly to full arm extension.'
   ], true);

-- ---------------------------------------------------------------------------
-- Exercises — Legs
-- ---------------------------------------------------------------------------

INSERT INTO public.exercises
  (id, category_id, name, slug, difficulty, equipment, primary_muscle,
   secondary_muscles, is_compound, tracks_weight, tracks_reps, instructions, is_system)
VALUES
  ('ex-l001', 'cat-004', 'Barbell Back Squat', 'barbell-back-squat',
   'advanced', ARRAY['barbell']::public.equipment_type[], 'quadriceps',
   ARRAY['glutes','hamstrings','core','lower_back']::public.muscle_group_type[], true, true, true,
   ARRAY[
     'Rest bar across upper traps, step back from rack.',
     'Stand with feet shoulder-width, toes out 15-30°.',
     'Brace core, sit hips back and down, knees tracking over toes.',
     'Descend until thighs are at least parallel to floor.',
     'Drive through full foot to return to standing.'
   ], true),

  ('ex-l002', 'cat-004', 'Romanian Deadlift', 'romanian-deadlift',
   'intermediate', ARRAY['barbell']::public.equipment_type[], 'hamstrings',
   ARRAY['glutes','lower_back']::public.muscle_group_type[], true, true, true,
   ARRAY[
     'Stand with barbell at hip height, overhand grip.',
     'Hinge at hips, pushing them back, lowering bar along legs.',
     'Feel stretch in hamstrings, keeping back flat.',
     'Drive hips forward to return to standing.'
   ], true),

  ('ex-l003', 'cat-004', 'Walking Lunges', 'walking-lunges',
   'beginner', ARRAY['bodyweight','dumbbell']::public.equipment_type[], 'quadriceps',
   ARRAY['glutes','hamstrings','calves']::public.muscle_group_type[], true, false, true,
   ARRAY[
     'Stand tall, feet together, dumbbells at sides.',
     'Step forward with one leg, lowering back knee toward floor.',
     'Push through front heel to bring back foot forward.',
     'Alternate legs for prescribed reps.'
   ], true),

  ('ex-l004', 'cat-004', 'Leg Press', 'leg-press',
   'beginner', ARRAY['machine']::public.equipment_type[], 'quadriceps',
   ARRAY['glutes','hamstrings']::public.muscle_group_type[], true, true, true,
   ARRAY[
     'Sit in leg press machine, feet shoulder-width on platform.',
     'Release safety handles and lower platform until knees reach 90°.',
     'Press through full foot to extend legs (do not lock knees).',
     'Control the descent every rep.'
   ], true),

  ('ex-l005', 'cat-004', 'Calf Raise', 'calf-raise',
   'beginner', ARRAY['machine','bodyweight']::public.equipment_type[], 'calves',
   ARRAY[]::public.muscle_group_type[], false, true, true,
   ARRAY[
     'Stand on edge of a step or calf raise platform.',
     'Lower heels below step level for full stretch.',
     'Rise onto toes as high as possible.',
     'Hold 1 second at top, then lower under control.'
   ], true);

-- ---------------------------------------------------------------------------
-- Exercises — Shoulders
-- ---------------------------------------------------------------------------

INSERT INTO public.exercises
  (id, category_id, name, slug, difficulty, equipment, primary_muscle,
   secondary_muscles, is_compound, tracks_weight, tracks_reps, instructions, is_system)
VALUES
  ('ex-s001', 'cat-003', 'Overhead Press', 'overhead-press',
   'intermediate', ARRAY['barbell']::public.equipment_type[], 'front_deltoids',
   ARRAY['shoulders','triceps']::public.muscle_group_type[], true, true, true,
   ARRAY[
     'Set barbell at chest height on a rack.',
     'Grip bar just outside shoulder width.',
     'Brace core, glutes tight, press bar directly overhead.',
     'Shift head back to clear bar path, then push through at lockout.',
     'Lower under control to clavicle level.'
   ], true),

  ('ex-s002', 'cat-003', 'Dumbbell Lateral Raise', 'dumbbell-lateral-raise',
   'beginner', ARRAY['dumbbell']::public.equipment_type[], 'shoulders',
   ARRAY[]::public.muscle_group_type[], false, true, true,
   ARRAY[
     'Stand with dumbbells at sides, slight elbow bend.',
     'Raise arms out to sides until parallel to floor.',
     'Pause briefly at top, then lower under control.',
     'Avoid swinging or shrugging.'
   ], true),

  ('ex-s003', 'cat-003', 'Face Pull', 'face-pull',
   'beginner', ARRAY['cable']::public.equipment_type[], 'rear_deltoids',
   ARRAY['upper_back','shoulders']::public.muscle_group_type[], false, true, true,
   ARRAY[
     'Set rope attachment to upper chest height on cable.',
     'Pull rope toward face, elbows flaring wide.',
     'External-rotate at the top (hands beside ears).',
     'Return slowly to start under control.'
   ], true);

-- ---------------------------------------------------------------------------
-- Exercises — Biceps
-- ---------------------------------------------------------------------------

INSERT INTO public.exercises
  (id, category_id, name, slug, difficulty, equipment, primary_muscle,
   secondary_muscles, is_compound, tracks_weight, tracks_reps, instructions, is_system)
VALUES
  ('ex-bi001', 'cat-005', 'Barbell Curl', 'barbell-curl',
   'beginner', ARRAY['barbell']::public.equipment_type[], 'biceps',
   ARRAY['forearms']::public.muscle_group_type[], false, true, true,
   ARRAY[
     'Stand with barbell using underhand grip, shoulder-width.',
     'Keep elbows pinned against sides, curl bar to chest.',
     'Squeeze biceps at top, then lower slowly.'
   ], true),

  ('ex-bi002', 'cat-005', 'Hammer Curl', 'hammer-curl',
   'beginner', ARRAY['dumbbell']::public.equipment_type[], 'biceps',
   ARRAY['forearms']::public.muscle_group_type[], false, true, true,
   ARRAY[
     'Hold dumbbells with neutral grip (thumbs up).',
     'Curl both dumbbells simultaneously, keeping elbows stationary.',
     'Squeeze at top and lower slowly.'
   ], true);

-- ---------------------------------------------------------------------------
-- Exercises — Triceps
-- ---------------------------------------------------------------------------

INSERT INTO public.exercises
  (id, category_id, name, slug, difficulty, equipment, primary_muscle,
   secondary_muscles, is_compound, tracks_weight, tracks_reps, instructions, is_system)
VALUES
  ('ex-t001', 'cat-006', 'Cable Tricep Pushdown', 'cable-tricep-pushdown',
   'beginner', ARRAY['cable']::public.equipment_type[], 'triceps',
   ARRAY[]::public.muscle_group_type[], false, true, true,
   ARRAY[
     'Attach straight bar or rope to high cable pulley.',
     'Stand facing machine, elbows pinned to sides at 90°.',
     'Push bar/rope down until arms are fully extended.',
     'Slowly return to starting position.'
   ], true),

  ('ex-t002', 'cat-006', 'Skull Crusher', 'skull-crusher',
   'intermediate', ARRAY['barbell','bench']::public.equipment_type[], 'triceps',
   ARRAY[]::public.muscle_group_type[], false, true, true,
   ARRAY[
     'Lie on bench, hold EZ-bar above chest, arms straight.',
     'Hinge only at elbows, lowering bar toward forehead.',
     'Extend arms back to starting position.'
   ], true);

-- ---------------------------------------------------------------------------
-- Exercises — Core
-- ---------------------------------------------------------------------------

INSERT INTO public.exercises
  (id, category_id, name, slug, difficulty, equipment, primary_muscle,
   secondary_muscles, tracks_weight, tracks_reps, tracks_duration_secs, instructions, is_system)
VALUES
  ('ex-co001', 'cat-007', 'Plank', 'plank',
   'beginner', ARRAY['bodyweight']::public.equipment_type[], 'core',
   ARRAY['shoulders','glutes']::public.muscle_group_type[], false, false, true,
   ARRAY[
     'Start in forearm plank — elbows under shoulders, body straight.',
     'Brace core hard, squeeze glutes and quads.',
     'Hold for prescribed duration without letting hips sag.'
   ], true),

  ('ex-co002', 'cat-007', 'Cable Crunch', 'cable-crunch',
   'beginner', ARRAY['cable']::public.equipment_type[], 'core',
   ARRAY[]::public.muscle_group_type[], false, true, true, false,
   ARRAY[
     'Kneel below a high cable pulley with rope attachment.',
     'Hold rope ends beside ears, flex at waist crunching elbows to thighs.',
     'Squeeze abs at bottom, return slowly to start.'
   ], true),

  ('ex-co003', 'cat-007', 'Hanging Leg Raise', 'hanging-leg-raise',
   'intermediate', ARRAY['pull_up_bar']::public.equipment_type[], 'core',
   ARRAY['hip_flexors']::public.muscle_group_type[], false, false, true, false,
   ARRAY[
     'Hang from pull-up bar with overhand grip.',
     'Keep legs straight, raise them until parallel to floor.',
     'Lower slowly without swinging.'
   ], true);

-- ---------------------------------------------------------------------------
-- Exercises — Cardio
-- ---------------------------------------------------------------------------

INSERT INTO public.exercises
  (id, category_id, name, slug, difficulty, equipment, primary_muscle,
   secondary_muscles, is_compound, tracks_weight, tracks_reps,
   tracks_duration_secs, tracks_distance_m, tracks_calories, instructions, is_system)
VALUES
  ('ex-cd001', 'cat-008', 'Treadmill Run', 'treadmill-run',
   'beginner', ARRAY['machine']::public.equipment_type[], 'cardio',
   ARRAY['quadriceps','hamstrings','calves']::public.muscle_group_type[], true, false, false, true, true, true,
   ARRAY[
     'Set treadmill to desired speed and incline.',
     'Maintain upright posture with slight forward lean.',
     'Land mid-foot, arms bent at 90° swinging naturally.',
     'Breathe rhythmically — 3 steps inhale, 2 steps exhale.'
   ], true),

  ('ex-cd002', 'cat-008', 'Assault Bike', 'assault-bike',
   'intermediate', ARRAY['machine']::public.equipment_type[], 'cardio',
   ARRAY['full_body']::public.muscle_group_type[], true, false, false, true, false, true,
   ARRAY[
     'Sit with feet on pedals, hands on moving handles.',
     'Pedal and push/pull handles simultaneously.',
     'Maintain consistent effort for prescribed duration.'
   ], true),

  ('ex-cd003', 'cat-008', 'Burpees', 'burpees',
   'intermediate', ARRAY['bodyweight']::public.equipment_type[], 'cardio',
   ARRAY['chest','core','quadriceps']::public.muscle_group_type[], true, false, true, false, false, false,
   ARRAY[
     'Stand, then drop hands to floor and jump feet back to plank.',
     'Perform one push-up.',
     'Jump feet back to hands, then explode upward with arms overhead.'
   ], true);

-- ---------------------------------------------------------------------------
-- Achievements Seed Data
-- ---------------------------------------------------------------------------

INSERT INTO public.achievements
  (id, name, slug, description, badge_icon, badge_color_hex, category,
   xp_reward, trigger_config, tier, display_order)
VALUES
  -- Workout milestones
  ('ach-001', 'First Rep', 'first-rep',
   'Complete your very first workout session.',
   'flash', '#6366f1', 'workout_count', 100,
   '{"metric": "workout_count", "threshold": 1}', 'bronze', 1),

  ('ach-002', 'Ten Sessions', 'ten-sessions',
   'Complete 10 total workout sessions.',
   'barbell-outline', '#8b5cf6', 'workout_count', 250,
   '{"metric": "workout_count", "threshold": 10}', 'silver', 2),

  ('ach-003', 'Half Century', 'half-century',
   'Complete 50 total workout sessions.',
   'trophy', '#f59e0b', 'workout_count', 500,
   '{"metric": "workout_count", "threshold": 50}', 'gold', 3),

  ('ach-004', 'Century Club', 'century-club',
   'Complete 100 total workout sessions.',
   'medal', '#ec4899', 'workout_count', 1000,
   '{"metric": "workout_count", "threshold": 100}', 'platinum', 4),

  -- Streaks
  ('ach-005', 'On Fire', 'on-fire',
   'Maintain a 7-day workout streak.',
   'flame', '#f43f5e', 'streak', 200,
   '{"metric": "streak_days", "threshold": 7}', 'bronze', 10),

  ('ach-006', 'Two Week Warrior', 'two-week-warrior',
   'Maintain a 14-day workout streak.',
   'flame', '#fb923c', 'streak', 400,
   '{"metric": "streak_days", "threshold": 14}', 'silver', 11),

  ('ach-007', 'Monthly Grind', 'monthly-grind',
   'Maintain a 30-day workout streak.',
   'bonfire', '#f59e0b', 'streak', 1000,
   '{"metric": "streak_days", "threshold": 30}', 'gold', 12),

  -- Personal Records
  ('ach-008', 'New Heights', 'new-heights',
   'Set your first Personal Record.',
   'trending-up', '#10b981', 'personal_record', 150,
   '{"metric": "pr_count", "threshold": 1}', 'bronze', 20),

  ('ach-009', 'PR Machine', 'pr-machine',
   'Set 10 Personal Records across any exercises.',
   'rocket', '#06b6d4', 'personal_record', 500,
   '{"metric": "pr_count", "threshold": 10}', 'gold', 21),

  -- Nutrition
  ('ach-010', 'Macro Maestro', 'macro-maestro',
   'Log nutrition for 7 consecutive days.',
   'nutrition', '#84cc16', 'nutrition', 200,
   '{"metric": "nutrition_log_streak", "threshold": 7}', 'silver', 30),

  -- Weight milestones (total volume lifted)
  ('ach-011', 'Iron Ton', 'iron-ton',
   'Lift a total of 10,000 kg across all sessions.',
   'barbell-outline', '#a855f7', 'weight_lifted', 300,
   '{"metric": "total_volume_kg", "threshold": 10000}', 'silver', 40),

  ('ach-012', 'Mega Lifter', 'mega-lifter',
   'Lift a total of 100,000 kg across all sessions.',
   'barbell-outline', '#ec4899', 'weight_lifted', 1000,
   '{"metric": "total_volume_kg", "threshold": 100000}', 'platinum', 41),

  -- Hidden / Easter egg
  ('ach-013', 'Night Owl', 'night-owl',
   'Complete a workout session between midnight and 5 AM.',
   'moon', '#312e81', 'special', 150,
   '{"metric": "session_hour_range", "min": 0, "max": 5}', 'gold', 90);
