-- =============================================================================
-- Migration 011: Exercise Library — Seed Data, Search Function & Favorites
-- FitTrack Pro Database Schema
-- =============================================================================
-- Description:
--   1. Seed exercise_categories with icon/color metadata
--   2. Seed a base set of system exercises across all muscle groups
--   3. Add full-text search helper function (uses pg_trgm for fuzzy match)
--   4. Create user_exercise_favorites table (bookmarked exercises)
-- Run order: 11
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Seed exercise_categories
-- ---------------------------------------------------------------------------

INSERT INTO public.exercise_categories
  (name, slug, description, icon_name, color_hex, display_order)
VALUES
  ('Chest',      'chest',      'Pectoral muscles and pressing movements',            'barbell-outline',      '#4F46E5', 1),
  ('Back',       'back',       'Lats, traps, rhomboids and pulling movements',       'arrow-up-outline',     '#7C3AED', 2),
  ('Shoulders',  'shoulders',  'Deltoids and shoulder complex',                      'body-outline',         '#f59e0b', 3),
  ('Legs',       'legs',       'Quads, hamstrings, glutes and calves',               'walk-outline',         '#c084fc', 4),
  ('Biceps',     'biceps',     'Bicep curls and supination movements',               'fitness-outline',      '#10b981', 5),
  ('Triceps',    'triceps',    'Tricep extensions and pushing isolation',            'flame-outline',        '#06b6d4', 6),
  ('Core',       'core',       'Abs, obliques and stabilisation exercises',          'nuclear-outline',      '#f97316', 7),
  ('Cardio',     'cardio',     'Cardiovascular conditioning and endurance',          'heart-outline',        '#ef4444', 8),
  ('Full Body',  'full-body',  'Compound movements targeting multiple groups',       'flash-outline',        '#8b5cf6', 9)
ON CONFLICT (slug) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 2. Seed system exercises
--    Uses a CTE to resolve category IDs cleanly.
-- ---------------------------------------------------------------------------

WITH cats AS (
  SELECT id, slug FROM public.exercise_categories WHERE deleted_at IS NULL
)
INSERT INTO public.exercises
  (category_id, name, slug, description, instructions, tips,
   difficulty, equipment, primary_muscle, secondary_muscles,
   is_compound, is_system)
SELECT
  c.id,
  e.name, e.slug, e.description,
  e.instructions, e.tips,
  e.difficulty::public.difficulty_level_type,
  e.equipment::public.equipment_type[],
  e.primary_muscle::public.muscle_group_type,
  e.secondary_muscles::public.muscle_group_type[],
  e.is_compound, true
FROM cats c
JOIN (VALUES

  -- ── CHEST ────────────────────────────────────────────────────────────────
  ('chest', 'Barbell Bench Press', 'barbell-bench-press',
   'The king of chest exercises — a horizontal push using a barbell for maximum load.',
   ARRAY[
     'Lie flat on the bench with feet firmly on the floor. Grip the barbell just outside shoulder width.',
     'Unrack and hold the bar directly over your lower chest with arms fully extended.',
     'Inhale and lower the bar to mid-chest in a controlled arc, keeping elbows at ~75°.',
     'Drive the bar back to lockout, exhaling and squeezing the chest at the top.'
   ],
   ARRAY['Keep your shoulder blades retracted throughout', 'Avoid flaring elbows past 90°', 'Drive your feet into the floor for leg drive'],
   'intermediate', ARRAY['barbell','bench'], 'chest', ARRAY['triceps','front_deltoids'], true),

  ('chest', 'Incline Dumbbell Press', 'incline-dumbbell-press',
   'Targets the upper chest with dumbbells on a 30-45° incline.',
   ARRAY[
     'Set bench to 30-45°. Hold dumbbells at chest level with palms facing forward.',
     'Press the dumbbells upward and slightly inward until arms are extended.',
     'Lower slowly under control to the starting position.'
   ],
   ARRAY['Do not go too steep — keep incline under 45°', 'Control the descent for maximum tension'],
   'intermediate', ARRAY['dumbbell','bench'], 'chest', ARRAY['front_deltoids','triceps'], true),

  ('chest', 'Cable Fly', 'cable-fly',
   'Isolation fly movement using cables for constant tension across the full range of motion.',
   ARRAY[
     'Set both cable pulleys to shoulder height. Grab handles and step forward into a split stance.',
     'With a slight elbow bend, arc both handles inward and downward until they meet at chest level.',
     'Squeeze the chest at the peak contraction, then open arms back slowly.'
   ],
   ARRAY['Maintain a fixed elbow angle throughout', 'Focus on the squeeze, not the weight'],
   'beginner', ARRAY['cable'], 'chest', ARRAY['front_deltoids'], false),

  ('chest', 'Push-Up', 'push-up',
   'Classic bodyweight pressing exercise for chest, triceps and core stability.',
   ARRAY[
     'Start in a high plank: hands shoulder-width, body in a straight line.',
     'Lower your chest to just above the floor, elbows at ~45° from your torso.',
     'Press back to full arm extension, squeezing the chest at the top.'
   ],
   ARRAY['Squeeze your glutes and core to maintain alignment', 'Full range beats partial reps'],
   'beginner', ARRAY['bodyweight'], 'chest', ARRAY['triceps','core'], true),

  -- ── BACK ────────────────────────────────────────────────────────────────
  ('back', 'Conventional Deadlift', 'conventional-deadlift',
   'A foundational pull that targets the posterior chain from glutes to traps.',
   ARRAY[
     'Stand with the barbell over mid-foot, feet hip-width apart.',
     'Hinge at the hips and bend knees to grip the bar just outside your legs.',
     'Take a deep breath, brace your core, flatten your back and drive through the floor.',
     'Lock out hips and knees at the top, then lower under control.'
   ],
   ARRAY['Maintain a neutral spine — never round the lower back', 'Bar should drag up your shins', 'Hip hinge first on the way down'],
   'advanced', ARRAY['barbell'], 'lower_back', ARRAY['glutes','hamstrings','lats','upper_back'], true),

  ('back', 'Pull-Up', 'pull-up',
   'Upper body pulling movement using bodyweight for lat width and bicep strength.',
   ARRAY[
     'Hang from a pull-up bar with a pronated grip, hands shoulder-width apart.',
     'Initiate by depressing your scapulae, then drive your elbows down toward your hips.',
     'Pull until your chin clears the bar, then lower slowly to a dead hang.'
   ],
   ARRAY['Start the pull with your shoulder blades, not your arms', 'Full extension at the bottom for maximum range'],
   'intermediate', ARRAY['pull_up_bar'], 'lats', ARRAY['biceps','upper_back','rear_deltoids'], true),

  ('back', 'Barbell Bent-Over Row', 'barbell-bent-over-row',
   'Heavy compound row for back thickness targeting the middle and upper back.',
   ARRAY[
     'Hinge forward to about 45°, gripping the barbell with a pronated grip.',
     'Drive your elbows back and row the bar to your lower abdomen.',
     'Squeeze your shoulder blades together at the top, then lower under control.'
   ],
   ARRAY['Keep your hips higher than your knees', 'Brace the core to protect the spine'],
   'intermediate', ARRAY['barbell'], 'upper_back', ARRAY['lats','biceps','rear_deltoids'], true),

  ('back', 'Lat Pulldown', 'lat-pulldown',
   'Cable pulldown machine exercise for lat width — great pull-up progression.',
   ARRAY[
     'Sit with thighs secured under the pad, grip the bar wider than shoulder-width.',
     'Lean slightly back and pull the bar down to your upper chest.',
     'Slowly release the bar back to full arm extension.'
   ],
   ARRAY['Pull to the front — behind-the-neck puts the cervical spine at risk', 'Lead with your elbows'],
   'beginner', ARRAY['cable','machine'], 'lats', ARRAY['biceps','upper_back'], true),

  -- ── SHOULDERS ──────────────────────────────────────────────────────────
  ('shoulders', 'Overhead Press', 'overhead-press',
   'Compound shoulder press with a barbell or dumbbells performed standing or seated.',
   ARRAY[
     'Set the barbell at chest height in a rack. Grip just outside shoulder-width.',
     'Unrack, brace the core, and press the bar directly overhead.',
     'At lockout push your head forward slightly so the bar is over your midfoot.',
     'Lower under control back to collarbone level.'
   ],
   ARRAY['Keep your glutes and core tight', 'Avoid excessive lumbar arch — tuck the pelvis'],
   'intermediate', ARRAY['barbell'], 'shoulders', ARRAY['triceps','front_deltoids','core'], true),

  ('shoulders', 'Dumbbell Lateral Raise', 'dumbbell-lateral-raise',
   'Isolation exercise for the medial (side) deltoid for shoulder width.',
   ARRAY[
     'Stand with dumbbells at your sides, slight bend in the elbows.',
     'Raise both arms laterally until they are parallel to the floor.',
     'Lower slowly — avoid letting gravity do the work.'
   ],
   ARRAY['Lead with your elbows, not your wrists', 'Lighten the load and focus on mind-muscle connection'],
   'beginner', ARRAY['dumbbell'], 'shoulders', ARRAY['upper_back'], false),

  ('shoulders', 'Face Pull', 'face-pull',
   'Cable exercise for rear deltoids and external rotators — great for shoulder health.',
   ARRAY[
     'Attach a rope to a high cable pulley. Grip with palms facing inward.',
     'Pull the rope toward your face, flaring elbows high and wide.',
     'Externally rotate so your hands end up beside your ears.',
     'Return slowly to the starting position.'
   ],
   ARRAY['Keep upper arms parallel to the floor', 'Prioritize external rotation over load'],
   'beginner', ARRAY['cable'], 'rear_deltoids', ARRAY['upper_back','shoulders'], false),

  -- ── LEGS ───────────────────────────────────────────────────────────────
  ('legs', 'Barbell Back Squat', 'barbell-back-squat',
   'The cornerstone of leg training — high-bar or low-bar squat for total leg development.',
   ARRAY[
     'Position bar across the upper traps (high-bar) or rear delts (low-bar).',
     'Unrack, take two steps back, feet shoulder-width with slight toe turnout.',
     'Hinge at hips and knees simultaneously, keeping the chest up.',
     'Descend until thighs are parallel or below, then drive back up through the whole foot.'
   ],
   ARRAY['Knees should track over toes throughout', 'Breathe into your belly and brace before each rep', 'Hip crease must pass the knee at depth'],
   'advanced', ARRAY['barbell'], 'quadriceps', ARRAY['glutes','hamstrings','core'], true),

  ('legs', 'Romanian Deadlift', 'romanian-deadlift',
   'Hip-hinge movement that isolates the hamstrings and glutes through a long range of motion.',
   ARRAY[
     'Stand tall with the barbell in front of you at arms length.',
     'Push your hips back while hinging forward, lowering the bar along your legs.',
     'Feel a deep stretch in the hamstrings, then drive hips forward to stand.',
     'Keep the bar close throughout the entire movement.'
   ],
   ARRAY['Never round the lower back — maintain neutral spine', 'Feel the stretch before you stand'],
   'intermediate', ARRAY['barbell'], 'hamstrings', ARRAY['glutes','lower_back'], true),

  ('legs', 'Leg Press', 'leg-press',
   'Machine-based quad exercise allowing heavier loading without spinal compression.',
   ARRAY[
     'Sit with back and hips flat against the pad. Place feet shoulder-width at mid-plate.',
     'Release safety handles and lower the platform until knees reach 90°.',
     'Push through the whole foot to extend your legs, stopping short of lockout.'
   ],
   ARRAY['Do not let your lower back peel off the pad', 'Foot position changes emphasis — high = glutes, low = quads'],
   'beginner', ARRAY['machine'], 'quadriceps', ARRAY['glutes','hamstrings'], true),

  ('legs', 'Walking Lunge', 'walking-lunge',
   'Unilateral leg exercise for quads, glutes and balance — high caloric demand.',
   ARRAY[
     'Stand tall with dumbbells (or unloaded). Step forward into a deep lunge.',
     'Lower your back knee to near the floor, keeping front shin vertical.',
     'Drive through the front heel to bring the back foot forward for the next step.'
   ],
   ARRAY['Keep your torso upright throughout', 'Push the floor away, do not pull your leg forward'],
   'beginner', ARRAY['bodyweight','dumbbell'], 'quadriceps', ARRAY['glutes','hamstrings'], false),

  ('legs', 'Calf Raise', 'calf-raise',
   'Isolation exercise for the gastrocnemius and soleus for calf development.',
   ARRAY[
     'Stand with the balls of your feet on a raised surface, heels hanging off.',
     'Lower your heels as far as possible for a full stretch.',
     'Drive up onto your toes as high as possible, squeezing the calves at the top.'
   ],
   ARRAY['Full range of motion beats partial reps for calves', 'Pause at the top and bottom for maximum tension'],
   'beginner', ARRAY['bodyweight','machine'], 'calves', ARRAY[], false),

  -- ── BICEPS ─────────────────────────────────────────────────────────────
  ('biceps', 'Barbell Curl', 'barbell-curl',
   'Classic mass-building bicep exercise allowing heavy loading.',
   ARRAY[
     'Stand holding a barbell with an underhand grip, shoulder-width.',
     'Pin your elbows at your sides and curl the bar upward.',
     'Squeeze the biceps hard at the top, then lower slowly over 2-3 seconds.'
   ],
   ARRAY['Avoid swinging — keep your torso still', 'Full extension at the bottom for complete range'],
   'beginner', ARRAY['barbell'], 'biceps', ARRAY['forearms'], false),

  ('biceps', 'Hammer Curl', 'hammer-curl',
   'Neutral-grip curl that targets the brachialis and brachioradialis for arm thickness.',
   ARRAY[
     'Hold dumbbells with a neutral (thumbs up) grip at your sides.',
     'Curl upward, keeping the neutral grip throughout — do not rotate the wrist.',
     'Lower under control to full extension.'
   ],
   ARRAY['Neutral grip shifts emphasis to the brachialis under the biceps', 'Keep elbows pinned to your sides'],
   'beginner', ARRAY['dumbbell'], 'biceps', ARRAY['forearms'], false),

  -- ── TRICEPS ────────────────────────────────────────────────────────────
  ('triceps', 'Close-Grip Bench Press', 'close-grip-bench-press',
   'Compound tricep exercise using a barbell with a narrow grip for maximal load.',
   ARRAY[
     'Lie on a flat bench, grip the barbell at shoulder-width (narrower than normal bench).',
     'Lower the bar to your lower chest keeping elbows tucked at your sides.',
     'Drive back to full extension, squeezing the triceps at lockout.'
   ],
   ARRAY['Do not go narrower than shoulder-width — increases wrist stress', 'Keep elbows in throughout the press'],
   'intermediate', ARRAY['barbell','bench'], 'triceps', ARRAY['chest','front_deltoids'], true),

  ('triceps', 'Tricep Rope Pushdown', 'tricep-rope-pushdown',
   'Cable isolation exercise for the tricep lateral and medial heads.',
   ARRAY[
     'Attach a rope to a high cable. Stand facing the machine, elbows at sides.',
     'Push the rope downward until your arms are fully extended.',
     'Splay the rope outward at the bottom for peak contraction.',
     'Slowly return to the starting position.'
   ],
   ARRAY['Keep your upper arms still — only forearms should move', 'Splay the rope at the bottom for full contraction'],
   'beginner', ARRAY['cable'], 'triceps', ARRAY[], false),

  -- ── CORE ───────────────────────────────────────────────────────────────
  ('core', 'Plank', 'plank',
   'Isometric core stabilization exercise for the entire anterior chain.',
   ARRAY[
     'Start in a forearm plank: elbows under shoulders, body in a straight line.',
     'Squeeze your glutes, brace your abs and breathe steadily.',
     'Hold the position without letting your hips sag or rise.'
   ],
   ARRAY['Do not hold your breath', 'Quality beats duration — stop before form breaks'],
   'beginner', ARRAY['bodyweight'], 'core', ARRAY['glutes','shoulders'], false),

  ('core', 'Hanging Leg Raise', 'hanging-leg-raise',
   'Advanced core exercise targeting the lower abs with a hip flexion movement.',
   ARRAY[
     'Hang from a pull-up bar with a shoulder-width grip.',
     'Brace your core and raise your legs until they are parallel to the floor (or higher).',
     'Lower slowly under control — avoid swinging.'
   ],
   ARRAY['If you cannot keep legs straight, bend your knees first', 'Initiate the movement with the abs, not hip flexors'],
   'advanced', ARRAY['pull_up_bar'], 'core', ARRAY['hip_flexors'], false),

  ('core', 'Cable Crunch', 'cable-crunch',
   'Weighted crunch using a cable machine for progressive overload on the abs.',
   ARRAY[
     'Kneel in front of a high cable with a rope attachment. Hold rope at your ears.',
     'Round your spine downward, bringing your elbows toward your knees.',
     'Squeeze the abs hard, then slowly return to the upright position.'
   ],
   ARRAY['The movement comes from the spine rounding, not hip flexion', 'Add weight progressively for hypertrophy'],
   'intermediate', ARRAY['cable'], 'core', ARRAY['obliques'], false),

  -- ── CARDIO ─────────────────────────────────────────────────────────────
  ('cardio', 'Treadmill Run', 'treadmill-run',
   'Steady-state or interval cardio on a treadmill for cardiovascular fitness.',
   ARRAY[
     'Set speed to your target pace. Start at a 5-minute warm-up walk.',
     'Maintain an upright posture, landing mid-foot beneath your hips.',
     'For HIIT: alternate 30-60s sprints with 90s recovery walks.',
     'Cool down with 5 minutes at a walking pace.'
   ],
   ARRAY['Land mid-foot, not heel-strike', 'Aim for a cadence of ~170 steps per minute'],
   'beginner', ARRAY['machine'], 'cardio', ARRAY[], false),

  ('cardio', 'Rowing Machine', 'rowing-machine',
   'Full-body low-impact cardio using a rowing ergometer for aerobic and muscular endurance.',
   ARRAY[
     'Sit with feet secured and shins vertical. Grip the handle with an overhand grip.',
     'Push legs first, then lean back slightly and draw the handle to your lower chest.',
     'Reverse: arms out, then lean forward, then let your knees bend to return.'
   ],
   ARRAY['The sequence is legs → back → arms on the drive; reverse on recovery', 'Target 500m split times for intensity calibration'],
   'beginner', ARRAY['machine'], 'cardio', ARRAY['upper_back','lats','core'], true),

  -- ── FULL BODY ──────────────────────────────────────────────────────────
  ('full-body', 'Power Clean', 'power-clean',
   'Olympic weightlifting movement for explosive full-body power development.',
   ARRAY[
     'Set up as for a deadlift. Perform an explosive pull to bring the bar above your waist.',
     'As the bar rises, drop into a partial squat and rotate your elbows under the bar.',
     'Catch the bar on your front deltoids in the quarter-squat position.',
     'Stand to full extension, then lower the bar back to the floor.'
   ],
   ARRAY['Master the deadlift and hang power clean first', 'The pull is explosive — use your hips, not your arms'],
   'elite', ARRAY['barbell'], 'full_body', ARRAY['quadriceps','glutes','upper_back','shoulders'], true),

  ('full-body', 'Kettlebell Swing', 'kettlebell-swing',
   'Hip-hinge explosive movement for posterior chain power and conditioning.',
   ARRAY[
     'Stand with feet shoulder-width, kettlebell between your feet.',
     'Hike the bell back between your legs, then explosively drive your hips forward.',
     'Let the bell float to chest/shoulder height — do not squat or lift with your arms.',
     'Let the bell swing back and immediately hinge for the next rep.'
   ],
   ARRAY['This is a hip hinge, NOT a squat', 'Power comes from the hip snap, not arm lift', 'Squeeze glutes and core at the top'],
   'intermediate', ARRAY['kettlebell'], 'full_body', ARRAY['glutes','hamstrings','core','shoulders'], true)

) AS e(cat_slug, name, slug, description, instructions, tips, difficulty, equipment, primary_muscle, secondary_muscles, is_compound)
ON (c.slug = e.cat_slug)
ON CONFLICT (slug) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 3. Full-text search helper function
--    Returns exercises matching a text query using pg_trgm similarity.
--    Client can use: SELECT * FROM search_exercises('bench press', 0.15)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.search_exercises(
  query       TEXT,
  min_sim     FLOAT  DEFAULT 0.1,
  p_limit     INT    DEFAULT 50,
  p_offset    INT    DEFAULT 0
)
RETURNS TABLE (
  id                UUID,
  name              TEXT,
  slug              TEXT,
  description       TEXT,
  difficulty        TEXT,
  equipment         TEXT[],
  primary_muscle    TEXT,
  secondary_muscles TEXT[],
  is_compound       BOOLEAN,
  category_name     TEXT,
  category_slug     TEXT,
  category_color    TEXT,
  similarity_score  FLOAT
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    e.id,
    e.name::TEXT,
    e.slug,
    e.description,
    e.difficulty::TEXT,
    e.equipment::TEXT[],
    e.primary_muscle::TEXT,
    e.secondary_muscles::TEXT[],
    e.is_compound,
    ec.name::TEXT AS category_name,
    ec.slug AS category_slug,
    ec.color_hex AS category_color,
    GREATEST(
      similarity(e.name::TEXT, query),
      similarity(e.description, query),
      similarity(e.primary_muscle::TEXT, query)
    ) AS similarity_score
  FROM public.exercises e
  JOIN public.exercise_categories ec ON ec.id = e.category_id
  WHERE
    e.deleted_at IS NULL
    AND ec.deleted_at IS NULL
    AND (
      e.name::TEXT ILIKE '%' || query || '%'
      OR e.description ILIKE '%' || query || '%'
      OR e.primary_muscle::TEXT ILIKE '%' || query || '%'
      OR similarity(e.name::TEXT, query) >= min_sim
    )
  ORDER BY similarity_score DESC, e.name
  LIMIT p_limit OFFSET p_offset;
$$;

COMMENT ON FUNCTION public.search_exercises IS
  'Fuzzy full-text exercise search using pg_trgm. Returns matches by name, description, or muscle group.';

-- ---------------------------------------------------------------------------
-- 4. Table: user_exercise_favorites
--    Users can bookmark exercises for quick access.
-- ---------------------------------------------------------------------------

CREATE TABLE public.user_exercise_favorites (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID        NOT NULL
                            REFERENCES public.profiles(id) ON DELETE CASCADE,
  exercise_id   UUID        NOT NULL
                            REFERENCES public.exercises(id) ON DELETE CASCADE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT uef_unique_per_user UNIQUE (user_id, exercise_id)
);

COMMENT ON TABLE public.user_exercise_favorites IS
  'Exercises bookmarked by a user for quick access in the library.';

-- RLS for favorites
ALTER TABLE public.user_exercise_favorites ENABLE ROW LEVEL SECURITY;

CREATE POLICY uef_select_own
  ON public.user_exercise_favorites FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY uef_insert_own
  ON public.user_exercise_favorites FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY uef_delete_own
  ON public.user_exercise_favorites FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_uef_user
  ON public.user_exercise_favorites (user_id);

CREATE INDEX IF NOT EXISTS idx_uef_exercise
  ON public.user_exercise_favorites (exercise_id);

-- Trigram indexes for fast search
CREATE INDEX IF NOT EXISTS idx_exercises_name_trgm
  ON public.exercises USING gin (name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_exercises_desc_trgm
  ON public.exercises USING gin (description gin_trgm_ops);
