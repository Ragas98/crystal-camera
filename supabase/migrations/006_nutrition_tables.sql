-- =============================================================================
-- Migration 006: Nutrition Logging Tables
-- FitTrack Pro Database Schema
-- =============================================================================
-- Description: Food item database and daily nutrition/macro tracking.
-- Run order: 6
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Table: food_items
-- ---------------------------------------------------------------------------
-- Shared food/ingredient catalog (system + user-created entries).

CREATE TABLE public.food_items (
  id                    UUID          PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Identity
  name                  CITEXT        NOT NULL
                                      CHECK (char_length(name) BETWEEN 1 AND 200),
  brand_name            TEXT          CHECK (char_length(brand_name) <= 120),
  barcode               TEXT          UNIQUE,  -- EAN-13 / UPC-A

  -- Macros per 100g serving
  calories_per_100g     NUMERIC(7,2)  NOT NULL CHECK (calories_per_100g >= 0),
  protein_g_per_100g    NUMERIC(6,2)  NOT NULL DEFAULT 0 CHECK (protein_g_per_100g >= 0),
  carbs_g_per_100g      NUMERIC(6,2)  NOT NULL DEFAULT 0 CHECK (carbs_g_per_100g >= 0),
  fat_g_per_100g        NUMERIC(6,2)  NOT NULL DEFAULT 0 CHECK (fat_g_per_100g >= 0),

  -- Detailed macros (optional)
  sugar_g_per_100g      NUMERIC(6,2)  CHECK (sugar_g_per_100g >= 0),
  fiber_g_per_100g      NUMERIC(6,2)  CHECK (fiber_g_per_100g >= 0),
  saturated_fat_g_100g  NUMERIC(6,2)  CHECK (saturated_fat_g_100g >= 0),
  sodium_mg_per_100g    NUMERIC(7,2)  CHECK (sodium_mg_per_100g >= 0),
  cholesterol_mg_100g   NUMERIC(7,2)  CHECK (cholesterol_mg_100g >= 0),

  -- Micronutrients (mg per 100g)
  vitamin_c_mg_100g     NUMERIC(7,2)  CHECK (vitamin_c_mg_100g >= 0),
  calcium_mg_100g       NUMERIC(7,2)  CHECK (calcium_mg_100g >= 0),
  iron_mg_100g          NUMERIC(7,2)  CHECK (iron_mg_100g >= 0),
  potassium_mg_100g     NUMERIC(7,2)  CHECK (potassium_mg_100g >= 0),

  -- Standard serving
  serving_size_g        NUMERIC(7,2)  CHECK (serving_size_g > 0),
  serving_unit          TEXT          DEFAULT 'g',   -- 'g', 'ml', 'oz', 'cup', etc.

  -- Source & trust
  is_verified           BOOLEAN       NOT NULL DEFAULT false,
  is_system             BOOLEAN       NOT NULL DEFAULT true,
  created_by            UUID          REFERENCES auth.users(id) ON DELETE SET NULL,
  source                TEXT          DEFAULT 'manual'
                                      CHECK (source IN ('manual', 'openfoodfacts', 'usda', 'barcode_scan')),

  -- Audit
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  deleted_at            TIMESTAMPTZ
);

COMMENT ON TABLE public.food_items IS
  'Shared food/ingredient catalog with macronutrient data per 100g.';
COMMENT ON COLUMN public.food_items.barcode IS
  'EAN-13 or UPC-A barcode for scanner integration.';

-- ---------------------------------------------------------------------------
-- Table: nutrition_logs
-- ---------------------------------------------------------------------------
-- Each row = one food entry logged by a user for a specific meal/date.

CREATE TABLE public.nutrition_logs (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID          NOT NULL
                                  REFERENCES public.profiles(id) ON DELETE CASCADE,
  food_item_id      UUID          REFERENCES public.food_items(id) ON DELETE SET NULL,

  -- When / what meal
  logged_date       DATE          NOT NULL DEFAULT CURRENT_DATE,
  meal_type         public.meal_type NOT NULL DEFAULT 'other',
  logged_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),

  -- Quantity
  quantity_g        NUMERIC(8,2)  NOT NULL CHECK (quantity_g > 0),

  -- Computed nutrition (stored for historical accuracy if food item changes)
  calories          NUMERIC(8,2)  NOT NULL CHECK (calories >= 0),
  protein_g         NUMERIC(7,2)  NOT NULL DEFAULT 0 CHECK (protein_g >= 0),
  carbs_g           NUMERIC(7,2)  NOT NULL DEFAULT 0 CHECK (carbs_g >= 0),
  fat_g             NUMERIC(7,2)  NOT NULL DEFAULT 0 CHECK (fat_g >= 0),
  sugar_g           NUMERIC(7,2)  CHECK (sugar_g >= 0),
  fiber_g           NUMERIC(7,2)  CHECK (fiber_g >= 0),
  sodium_mg         NUMERIC(8,2)  CHECK (sodium_mg >= 0),

  -- Free-text fallback (if food not in DB)
  custom_food_name  TEXT          CHECK (char_length(custom_food_name) <= 200),
  notes             TEXT          CHECK (char_length(notes) <= 500),

  -- Audit
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  deleted_at        TIMESTAMPTZ
);

COMMENT ON TABLE public.nutrition_logs IS
  'Daily food and macro tracking entries per user per meal.';
COMMENT ON COLUMN public.nutrition_logs.calories IS
  'Snapshot of computed calories at time of logging — immune to future food_item edits.';

-- ---------------------------------------------------------------------------
-- Table: water_logs
-- ---------------------------------------------------------------------------
-- Hydration tracking separate from food to simplify aggregation.

CREATE TABLE public.water_logs (
  id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID          NOT NULL
                              REFERENCES public.profiles(id) ON DELETE CASCADE,
  logged_date   DATE          NOT NULL DEFAULT CURRENT_DATE,
  logged_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
  amount_ml     INTEGER       NOT NULL CHECK (amount_ml > 0),
  notes         TEXT          CHECK (char_length(notes) <= 200),

  -- Audit
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ   NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.water_logs IS
  'Hydration tracking — water intake entries in millilitres per day.';

-- ---------------------------------------------------------------------------
-- Table: nutrition_goals
-- ---------------------------------------------------------------------------
-- Per-user daily macro targets (can change over time).

CREATE TABLE public.nutrition_goals (
  id                    UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID          NOT NULL
                                      REFERENCES public.profiles(id) ON DELETE CASCADE,

  -- Effective date range
  effective_from        DATE          NOT NULL DEFAULT CURRENT_DATE,
  effective_to          DATE,

  -- Daily targets
  calorie_target        INTEGER       NOT NULL CHECK (calorie_target > 0),
  protein_target_g      NUMERIC(6,1)  NOT NULL CHECK (protein_target_g >= 0),
  carbs_target_g        NUMERIC(6,1)  NOT NULL CHECK (carbs_target_g >= 0),
  fat_target_g          NUMERIC(6,1)  NOT NULL CHECK (fat_target_g >= 0),
  water_target_ml       INTEGER       NOT NULL DEFAULT 2500
                                      CHECK (water_target_ml > 0),
  fiber_target_g        NUMERIC(5,1)  CHECK (fiber_target_g >= 0),

  -- Audit
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),

  CONSTRAINT nutrition_goals_date_range
    CHECK (effective_to IS NULL OR effective_to > effective_from)
);

COMMENT ON TABLE public.nutrition_goals IS
  'User daily macro goals — date-ranged to allow goal history tracking.';
