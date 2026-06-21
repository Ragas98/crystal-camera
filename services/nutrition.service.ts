/**
 * nutrition.service.ts
 * ──────────────────────────────────────────────────────────────────────────
 * Supabase API service layer for the Nutrition Tracking module.
 *
 * Handles:
 *  - fetchDailyNutritionSummary() — queries v_daily_nutrition for macro sums
 *  - fetchNutritionLogsForDate()  — gets daily food entries joined with food_items
 *  - logFoodItem()                — logs a system food item with macro calculations
 *  - logCustomFood()              — logs a custom food entry (free-text macros)
 *  - deleteFoodLog()              — soft deletes a food log entry
 *  - searchFoodItems()            — searches the food_items database
 *  - fetchWaterLogs()             — gets water intake logs for a date
 *  - logWater()                   — inserts a water consumption entry
 *  - deleteWaterLog()             — deletes a water entry
 *  - fetchOrCreateGoal()          — gets current targets or sets standard fallbacks
 *  - updateNutritionGoal()        — saves new daily target values
 */

import { supabase } from './supabase';

// ─── Types ──────────────────────────────────────────────────────────────────────

export type MealType =
  | 'breakfast'
  | 'morning_snack'
  | 'lunch'
  | 'afternoon_snack'
  | 'dinner'
  | 'evening_snack'
  | 'pre_workout'
  | 'post_workout'
  | 'other';

export interface FoodItem {
  id: string;
  name: string;
  brand_name: string | null;
  barcode: string | null;
  calories_per_100g: number;
  protein_g_per_100g: number;
  carbs_g_per_100g: number;
  fat_g_per_100g: number;
  serving_size_g: number | null;
  serving_unit: string;
  is_verified: boolean;
  is_system: boolean;
}

export interface NutritionLog {
  id: string;
  user_id: string;
  food_item_id: string | null;
  logged_date: string;
  meal_type: MealType;
  logged_at: string;
  quantity_g: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  sugar_g: number | null;
  fiber_g: number | null;
  sodium_mg: number | null;
  custom_food_name: string | null;
  notes: string | null;
  food_items?: FoodItem | null;
}

export interface WaterLog {
  id: string;
  user_id: string;
  logged_date: string;
  logged_at: string;
  amount_ml: number;
  notes: string | null;
}

export interface NutritionGoal {
  id: string;
  user_id: string;
  effective_from: string;
  effective_to: string | null;
  calorie_target: number;
  protein_target_g: number;
  carbs_target_g: number;
  fat_target_g: number;
  water_target_ml: number;
  fiber_target_g: number | null;
}

export interface DailySummary {
  total_calories: number;
  total_protein_g: number;
  total_carbs_g: number;
  total_fat_g: number;
  total_fiber_g: number;
  total_sodium_mg: number;
  entry_count: number;
}

// ─── Fetch Daily Nutrition Summary ─────────────────────────────────────────────

export async function fetchDailyNutritionSummary(
  userId: string,
  dateStr: string
): Promise<DailySummary> {
  try {
    const { data, error } = await supabase
      .from('v_daily_nutrition')
      .select('total_calories, total_protein_g, total_carbs_g, total_fat_g, total_fiber_g, total_sodium_mg, entry_count')
      .eq('user_id', userId)
      .eq('logged_date', dateStr)
      .maybeSingle();

    if (error) {
      console.error('[NutritionService] fetchDailyNutritionSummary error:', error.message);
      return getEmptySummary();
    }

    if (!data) {
      return getEmptySummary();
    }

    return {
      total_calories: Number(data.total_calories || 0),
      total_protein_g: Number(data.total_protein_g || 0),
      total_carbs_g: Number(data.total_carbs_g || 0),
      total_fat_g: Number(data.total_fat_g || 0),
      total_fiber_g: Number(data.total_fiber_g || 0),
      total_sodium_mg: Number(data.total_sodium_mg || 0),
      entry_count: Number(data.entry_count || 0),
    };
  } catch (e) {
    console.error('[NutritionService] fetchDailyNutritionSummary exception:', e);
    return getEmptySummary();
  }
}

function getEmptySummary(): DailySummary {
  return {
    total_calories: 0,
    total_protein_g: 0,
    total_carbs_g: 0,
    total_fat_g: 0,
    total_fiber_g: 0,
    total_sodium_mg: 0,
    entry_count: 0,
  };
}

// ─── Fetch Detailed Food Logs ──────────────────────────────────────────────────

export async function fetchNutritionLogsForDate(
  userId: string,
  dateStr: string
): Promise<NutritionLog[]> {
  try {
    const { data, error } = await supabase
      .from('nutrition_logs')
      .select(`
        id, user_id, food_item_id, logged_date, meal_type, logged_at,
        quantity_g, calories, protein_g, carbs_g, fat_g, sugar_g, fiber_g, sodium_mg,
        custom_food_name, notes,
        food_items (
          id, name, brand_name, barcode, calories_per_100g,
          protein_g_per_100g, carbs_g_per_100g, fat_g_per_100g,
          serving_size_g, serving_unit, is_verified, is_system
        )
      `)
      .eq('user_id', userId)
      .eq('logged_date', dateStr)
      .is('deleted_at', null)
      .order('logged_at', { ascending: true });

    if (error) {
      console.error('[NutritionService] fetchNutritionLogsForDate error:', error.message);
      return [];
    }

    return (data || []).map((row: any) => {
      // Safely transform join array or object to single object
      let foodItem: FoodItem | null = null;
      if (row.food_items) {
        const item = Array.isArray(row.food_items) ? row.food_items[0] : row.food_items;
        if (item) {
          foodItem = {
            id: item.id,
            name: item.name,
            brand_name: item.brand_name,
            barcode: item.barcode,
            calories_per_100g: Number(item.calories_per_100g),
            protein_g_per_100g: Number(item.protein_g_per_100g),
            carbs_g_per_100g: Number(item.carbs_g_per_100g),
            fat_g_per_100g: Number(item.fat_g_per_100g),
            serving_size_g: item.serving_size_g ? Number(item.serving_size_g) : null,
            serving_unit: item.serving_unit || 'g',
            is_verified: !!item.is_verified,
            is_system: !!item.is_system,
          };
        }
      }

      return {
        id: row.id,
        user_id: row.user_id,
        food_item_id: row.food_item_id,
        logged_date: row.logged_date,
        meal_type: row.meal_type as MealType,
        logged_at: row.logged_at,
        quantity_g: Number(row.quantity_g),
        calories: Number(row.calories),
        protein_g: Number(row.protein_g),
        carbs_g: Number(row.carbs_g),
        fat_g: Number(row.fat_g),
        sugar_g: row.sugar_g ? Number(row.sugar_g) : null,
        fiber_g: row.fiber_g ? Number(row.fiber_g) : null,
        sodium_mg: row.sodium_mg ? Number(row.sodium_mg) : null,
        custom_food_name: row.custom_food_name,
        notes: row.notes,
        food_items: foodItem,
      };
    });
  } catch (e) {
    console.error('[NutritionService] fetchNutritionLogsForDate exception:', e);
    return [];
  }
}

// ─── Log a Standard Food Item ──────────────────────────────────────────────────

export async function logFoodItem(params: {
  userId: string;
  foodItem: FoodItem;
  quantityG: number;
  mealType: MealType;
  dateStr: string;
  notes?: string;
}): Promise<boolean> {
  const { userId, foodItem, quantityG, mealType, dateStr, notes } = params;

  // Calculate macros proportionally based on quantity logged relative to 100g base
  const multiplier = quantityG / 100.0;
  const calories = Number((foodItem.calories_per_100g * multiplier).toFixed(2));
  const proteinG = Number((foodItem.protein_g_per_100g * multiplier).toFixed(2));
  const carbsG = Number((foodItem.carbs_g_per_100g * multiplier).toFixed(2));
  const fatG = Number((foodItem.fat_g_per_100g * multiplier).toFixed(2));

  try {
    const { error } = await supabase
      .from('nutrition_logs')
      .insert([{
        user_id: userId,
        food_item_id: foodItem.id,
        logged_date: dateStr,
        meal_type: mealType,
        quantity_g: quantityG,
        calories,
        protein_g: proteinG,
        carbs_g: carbsG,
        fat_g: fatG,
        notes: notes || null,
        logged_at: new Date().toISOString(),
      }]);

    if (error) {
      console.error('[NutritionService] logFoodItem DB error:', error.message);
      return false;
    }
    return true;
  } catch (e) {
    console.error('[NutritionService] logFoodItem exception:', e);
    return false;
  }
}

// ─── Log a Custom Food Entry ───────────────────────────────────────────────────

export async function logCustomFood(params: {
  userId: string;
  foodName: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  quantityG: number;
  mealType: MealType;
  dateStr: string;
  notes?: string;
}): Promise<boolean> {
  const {
    userId,
    foodName,
    calories,
    proteinG,
    carbsG,
    fatG,
    quantityG,
    mealType,
    dateStr,
    notes,
  } = params;

  try {
    const { error } = await supabase
      .from('nutrition_logs')
      .insert([{
        user_id: userId,
        custom_food_name: foodName,
        logged_date: dateStr,
        meal_type: mealType,
        quantity_g: quantityG,
        calories,
        protein_g: proteinG,
        carbs_g: carbsG,
        fat_g: fatG,
        notes: notes || null,
        logged_at: new Date().toISOString(),
      }]);

    if (error) {
      console.error('[NutritionService] logCustomFood DB error:', error.message);
      return false;
    }
    return true;
  } catch (e) {
    console.error('[NutritionService] logCustomFood exception:', e);
    return false;
  }
}

// ─── Delete Food Log Entry (Soft Delete) ───────────────────────────────────────

export async function deleteFoodLog(userId: string, logId: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('nutrition_logs')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', logId)
      .eq('user_id', userId);

    if (error) {
      console.error('[NutritionService] deleteFoodLog DB error:', error.message);
      return false;
    }
    return true;
  } catch (e) {
    console.error('[NutritionService] deleteFoodLog exception:', e);
    return false;
  }
}

// ─── Search Food Catalog ───────────────────────────────────────────────────────

export async function searchFoodItems(query: string): Promise<FoodItem[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) {
    // Return standard system items as a popular list initially
    const { data, error } = await supabase
      .from('food_items')
      .select('*')
      .is('deleted_at', null)
      .eq('is_system', true)
      .limit(10);
    
    if (error) return [];
    return (data || []) as FoodItem[];
  }

  try {
    const { data, error } = await supabase
      .from('food_items')
      .select('*')
      .is('deleted_at', null)
      .ilike('name', `%${cleanQuery}%`)
      .limit(30);

    if (error) {
      console.error('[NutritionService] searchFoodItems error:', error.message);
      return [];
    }

    return (data || []) as FoodItem[];
  } catch (e) {
    console.error('[NutritionService] searchFoodItems exception:', e);
    return [];
  }
}

// ─── Water Tracking ─────────────────────────────────────────────────────────────

export async function fetchWaterLogs(userId: string, dateStr: string): Promise<WaterLog[]> {
  try {
    const { data, error } = await supabase
      .from('water_logs')
      .select('id, user_id, logged_date, logged_at, amount_ml, notes')
      .eq('user_id', userId)
      .eq('logged_date', dateStr)
      .order('logged_at', { ascending: true });

    if (error) {
      console.error('[NutritionService] fetchWaterLogs error:', error.message);
      return [];
    }

    return (data || []) as WaterLog[];
  } catch (e) {
    console.error('[NutritionService] fetchWaterLogs exception:', e);
    return [];
  }
}

export async function logWater(userId: string, amountMl: number, dateStr: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('water_logs')
      .insert([{
        user_id: userId,
        logged_date: dateStr,
        amount_ml: amountMl,
        logged_at: new Date().toISOString(),
      }]);

    if (error) {
      console.error('[NutritionService] logWater DB error:', error.message);
      return false;
    }
    return true;
  } catch (e) {
    console.error('[NutritionService] logWater exception:', e);
    return false;
  }
}

export async function deleteWaterLog(userId: string, logId: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('water_logs')
      .delete()
      .eq('id', logId)
      .eq('user_id', userId);

    if (error) {
      console.error('[NutritionService] deleteWaterLog DB error:', error.message);
      return false;
    }
    return true;
  } catch (e) {
    console.error('[NutritionService] deleteWaterLog exception:', e);
    return false;
  }
}

// ─── Nutrition Goal Management ──────────────────────────────────────────────────

export async function fetchOrCreateGoal(
  userId: string,
  dateStr: string,
  fallbackCalorieTarget?: number | null
): Promise<NutritionGoal> {
  try {
    // 1. Fetch current active goal
    const { data, error } = await supabase
      .from('nutrition_goals')
      .select('*')
      .eq('user_id', userId)
      .lte('effective_from', dateStr)
      .or(`effective_to.is.null,effective_to.gte.${dateStr}`)
      .order('effective_from', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!error && data) {
      return data as NutritionGoal;
    }

    // 2. Fallback check: retrieve most recent goal regardless of active date range
    const { data: latestData, error: latestError } = await supabase
      .from('nutrition_goals')
      .select('*')
      .eq('user_id', userId)
      .order('effective_from', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!latestError && latestData) {
      return latestData as NutritionGoal;
    }

    // 3. Fallback: Create custom smart defaults
    const calorieTarget = fallbackCalorieTarget || 2000;
    // Standard healthy breakdown: 30% Protein, 40% Carbs, 30% Fat
    // Protein = 4 kcal/g, Carbs = 4 kcal/g, Fat = 9 kcal/g
    const proteinTargetG = Math.round((calorieTarget * 0.30) / 4);
    const carbsTargetG = Math.round((calorieTarget * 0.40) / 4);
    const fatTargetG = Math.round((calorieTarget * 0.30) / 9);
    const waterTargetMl = 2500;

    const { data: insertedGoal, error: insertError } = await supabase
      .from('nutrition_goals')
      .insert([{
        user_id: userId,
        effective_from: dateStr,
        calorie_target: calorieTarget,
        protein_target_g: proteinTargetG,
        carbs_target_g: carbsTargetG,
        fat_target_g: fatTargetG,
        water_target_ml: waterTargetMl,
      }])
      .select()
      .single();

    if (insertError) {
      console.error('[NutritionService] fetchOrCreateGoal insert error:', insertError.message);
      // Return unpersisted default object if insertion fails
      return {
        id: '',
        user_id: userId,
        effective_from: dateStr,
        effective_to: null,
        calorie_target: calorieTarget,
        protein_target_g: proteinTargetG,
        carbs_target_g: carbsTargetG,
        fat_target_g: fatTargetG,
        water_target_ml: waterTargetMl,
        fiber_target_g: null,
      };
    }

    return insertedGoal as NutritionGoal;
  } catch (e) {
    console.error('[NutritionService] fetchOrCreateGoal exception:', e);
    return {
      id: '',
      user_id: userId,
      effective_from: dateStr,
      effective_to: null,
      calorie_target: 2000,
      protein_target_g: 150,
      carbs_target_g: 200,
      fat_target_g: 65,
      water_target_ml: 2500,
      fiber_target_g: null,
    };
  }
}

export async function updateNutritionGoal(params: {
  userId: string;
  calorieTarget: number;
  proteinTargetG: number;
  carbsTargetG: number;
  fatTargetG: number;
  waterTargetMl: number;
  dateStr: string;
}): Promise<boolean> {
  const { userId, calorieTarget, proteinTargetG, carbsTargetG, fatTargetG, waterTargetMl, dateStr } = params;

  try {
    // Retrieve the current active goal, if any, to terminate it or update it
    const { data: existingGoals } = await supabase
      .from('nutrition_goals')
      .select('*')
      .eq('user_id', userId)
      .eq('effective_from', dateStr);

    // If a goal starts on this exact date already, we can overwrite it.
    // Otherwise we insert a new one to preserve historical tracking.
    if (existingGoals && existingGoals.length > 0) {
      const { error } = await supabase
        .from('nutrition_goals')
        .update({
          calorie_target: calorieTarget,
          protein_target_g: proteinTargetG,
          carbs_target_g: carbsTargetG,
          fat_target_g: fatTargetG,
          water_target_ml: waterTargetMl,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existingGoals[0].id);

      return !error;
    } else {
      // Find the previous goal and update its effective_to to yesterday if it's active
      const { data: previousGoal } = await supabase
        .from('nutrition_goals')
        .select('*')
        .eq('user_id', userId)
        .is('effective_to', null)
        .order('effective_from', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (previousGoal && previousGoal.effective_from < dateStr) {
        const yesterday = new Date(new Date(dateStr).getTime() - 86400000).toISOString().split('T')[0];
        await supabase
          .from('nutrition_goals')
          .update({ effective_to: yesterday })
          .eq('id', previousGoal.id);
      }

      // Insert new goal record
      const { error } = await supabase
        .from('nutrition_goals')
        .insert([{
          user_id: userId,
          effective_from: dateStr,
          calorie_target: calorieTarget,
          protein_target_g: proteinTargetG,
          carbs_target_g: carbsTargetG,
          fat_target_g: fatTargetG,
          water_target_ml: waterTargetMl,
        }]);

      return !error;
    }
  } catch (e) {
    console.error('[NutritionService] updateNutritionGoal exception:', e);
    return false;
  }
}
