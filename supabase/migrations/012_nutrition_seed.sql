-- =============================================================================
-- Migration 012: Seed Common Food Items for Catalog Search
-- FitTrack Pro Database Schema
-- =============================================================================
-- Description: Adds a comprehensive seed list of standard verified food items
--              to enable search and logging.
-- Run order: 12
-- =============================================================================

INSERT INTO public.food_items (
  name,
  brand_name,
  calories_per_100g,
  protein_g_per_100g,
  carbs_g_per_100g,
  fat_g_per_100g,
  serving_size_g,
  serving_unit,
  is_verified,
  is_system,
  source
) VALUES
  ('Chicken Breast (cooked, boneless)', 'USDA Standard', 165.00, 31.00, 0.00, 3.60, 100.00, 'g', true, true, 'manual'),
  ('Whole Egg (cooked, large)', 'USDA Standard', 155.00, 13.00, 1.10, 11.00, 50.00, 'g', true, true, 'manual'),
  ('Egg White (raw, large)', 'USDA Standard', 52.00, 11.00, 0.70, 0.20, 33.00, 'g', true, true, 'manual'),
  ('White Rice (cooked, long-grain)', 'USDA Standard', 130.00, 2.70, 28.00, 0.30, 150.00, 'g', true, true, 'manual'),
  ('Brown Rice (cooked)', 'USDA Standard', 111.00, 2.60, 23.00, 0.90, 150.00, 'g', true, true, 'manual'),
  ('Rolled Oats (dry)', 'Quaker Oats', 389.00, 16.90, 66.00, 6.90, 40.00, 'g', true, true, 'manual'),
  ('Atlantic Salmon (cooked)', 'USDA Standard', 206.00, 22.00, 0.00, 13.00, 120.00, 'g', true, true, 'manual'),
  ('Avocado (raw, Hass)', 'USDA Standard', 160.00, 2.00, 8.50, 14.70, 100.00, 'g', true, true, 'manual'),
  ('Banana (raw)', 'USDA Standard', 89.00, 1.10, 22.80, 0.30, 118.00, 'g', true, true, 'manual'),
  ('Sweet Potato (baked, in skin)', 'USDA Standard', 90.00, 2.00, 20.70, 0.10, 150.00, 'g', true, true, 'manual'),
  ('Peanut Butter (smooth)', 'Jif', 588.00, 25.00, 20.00, 50.00, 32.00, 'g', true, true, 'manual'),
  ('Whole Milk (3.25% fat)', 'USDA Standard', 61.00, 3.20, 4.80, 3.30, 240.00, 'ml', true, true, 'manual'),
  ('Skim Milk (fat-free)', 'USDA Standard', 34.00, 3.40, 5.00, 0.10, 240.00, 'ml', true, true, 'manual'),
  ('Whey Protein Powder (1 scoop)', 'Optimum Nutrition', 400.00, 80.00, 6.70, 3.30, 30.00, 'g', true, true, 'manual'),
  ('Lean Ground Beef (93% lean, cooked)', 'USDA Standard', 172.00, 26.00, 0.00, 7.60, 100.00, 'g', true, true, 'manual'),
  ('Greek Yogurt (0% fat, plain)', 'Chobani', 59.00, 10.00, 3.60, 0.40, 150.00, 'g', true, true, 'manual'),
  ('Almonds (raw)', 'Blue Diamond', 579.00, 21.00, 21.60, 49.90, 28.00, 'g', true, true, 'manual'),
  ('Tuna (canned in water, drained)', 'USDA Standard', 116.00, 26.00, 0.00, 1.00, 85.00, 'g', true, true, 'manual'),
  ('Broccoli (steamed)', 'USDA Standard', 35.00, 2.40, 7.00, 0.40, 100.00, 'g', true, true, 'manual'),
  ('Spinach (raw)', 'USDA Standard', 23.00, 2.90, 3.60, 0.40, 100.00, 'g', true, true, 'manual'),
  ('Blueberries (raw)', 'USDA Standard', 57.00, 0.70, 14.50, 0.30, 100.00, 'g', true, true, 'manual'),
  ('Apple (raw, with skin)', 'USDA Standard', 52.00, 0.30, 13.80, 0.20, 150.00, 'g', true, true, 'manual'),
  ('Olive Oil (extra virgin)', 'USDA Standard', 884.00, 0.00, 0.00, 100.00, 14.00, 'ml', true, true, 'manual'),
  ('Cottage Cheese (2% fat)', 'USDA Standard', 81.00, 10.40, 4.70, 2.30, 113.00, 'g', true, true, 'manual'),
  ('Quinoa (cooked)', 'USDA Standard', 120.00, 4.40, 21.30, 1.90, 185.00, 'g', true, true, 'manual'),
  ('Whole Wheat Bread (1 slice)', 'USDA Standard', 247.00, 13.00, 41.00, 3.40, 28.00, 'g', true, true, 'manual'),
  ('Chicken Thigh (cooked, skinless)', 'USDA Standard', 177.00, 24.00, 0.00, 8.00, 100.00, 'g', true, true, 'manual');
