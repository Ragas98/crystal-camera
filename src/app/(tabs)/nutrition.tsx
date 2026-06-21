import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  ActivityIndicator,
  Alert,
  TextInput,
  Modal,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useAuthStore } from '../../../store/useAuthStore';
import { Colors } from '../../../theme/colors';
import { Spacing, BorderRadius } from '../../../theme/spacing';
import { Typography } from '../../../theme/typography';
import * as NutritionService from '../../../services/nutrition.service';


interface SelectedDate {
  dateStr: string; // YYYY-MM-DD
  dayLabel: string; // "Mon", "Tue" etc.
  dayNum: string; // "20", "21" etc.
  isToday: boolean;
}

export default function NutritionScreen() {
  const { session, profile } = useAuthStore();
  const userId = session?.user?.id;

  // Active state date (defaults to today)
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    return new Date().toISOString().split('T')[0];
  });
  const [dateStrip, setDateStrip] = useState<SelectedDate[]>([]);

  // Core Data States
  const [summary, setSummary] = useState<NutritionService.DailySummary>({
    total_calories: 0,
    total_protein_g: 0,
    total_carbs_g: 0,
    total_fat_g: 0,
    total_fiber_g: 0,
    total_sodium_mg: 0,
    entry_count: 0,
  });
  const [logs, setLogs] = useState<NutritionService.NutritionLog[]>([]);
  const [waterLogs, setWaterLogs] = useState<NutritionService.WaterLog[]>([]);
  const [goal, setGoal] = useState<NutritionService.NutritionGoal>({
    id: '',
    user_id: '',
    effective_from: '',
    effective_to: null,
    calorie_target: 2000,
    protein_target_g: 150,
    carbs_target_g: 200,
    fat_target_g: 65,
    water_target_ml: 2500,
    fiber_target_g: null,
  });

  // UI state managers
  const [isPageLoading, setIsPageLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [expandedMeals, setExpandedMeals] = useState<Record<string, boolean>>({
    breakfast: true,
    lunch: true,
    dinner: true,
    snacks: true,
    other: true,
  });

  // Add Food Modal States
  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  const [activeModalTab, setActiveModalTab] = useState<'search' | 'custom'>('search');
  const [selectedMealTypeForLog, setSelectedMealTypeForLog] = useState<NutritionService.MealType>('breakfast');
  
  // Search food states
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<NutritionService.FoodItem[]>([]);
  const [isSearchingFood, setIsSearchingFood] = useState(false);
  const [selectedFoodForLog, setSelectedFoodForLog] = useState<NutritionService.FoodItem | null>(null);
  const [logWeightG, setLogWeightG] = useState('100');
  const [logFoodNotes, setLogFoodNotes] = useState('');
  const [isSubmittingLog, setIsSubmittingLog] = useState(false);

  // Custom food states
  const [customFoodName, setCustomFoodName] = useState('');
  const [customCalories, setCustomCalories] = useState('');
  const [customProtein, setCustomProtein] = useState('');
  const [customCarbs, setCustomCarbs] = useState('');
  const [customFat, setCustomFat] = useState('');
  const [customWeight, setCustomWeight] = useState('100');

  // Goal Editor States
  const [isGoalModalVisible, setIsGoalModalVisible] = useState(false);
  const [goalCalories, setGoalCalories] = useState('2000');
  const [goalProtein, setGoalProtein] = useState('150');
  const [goalCarbs, setGoalCarbs] = useState('200');
  const [goalFat, setGoalFat] = useState('65');
  const [goalWater, setGoalWater] = useState('2500');
  const [isSubmittingGoal, setIsSubmittingGoal] = useState(false);

  // Generate 7-day date selector strip around today
  useEffect(() => {
    const dates: SelectedDate[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = -3; i <= 3; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const dateStr = d.toISOString().split('T')[0];
      
      const dayLabel = d.toLocaleDateString('en-US', { weekday: 'short' });
      const dayNum = d.getDate().toString();
      const isToday = i === 0;

      dates.push({
        dateStr,
        dayLabel,
        dayNum,
        isToday,
      });
    }
    setTimeout(() => {
      setDateStrip(dates);
    }, 0);
  }, []);

  // Fetch all nutrition, goal, and water logs from services
  const loadDailyData = useCallback(async (targetDate: string, isSilent = false) => {
    if (!userId) return;
    if (!isSilent) setIsPageLoading(true);

    try {
      // 1. Fetch active target goal
      const fetchedGoal = await NutritionService.fetchOrCreateGoal(
        userId,
        targetDate,
        profile?.daily_calorie_goal
      );
      setGoal(fetchedGoal);

      // Pre-fill goal editor state
      setGoalCalories(fetchedGoal.calorie_target.toString());
      setGoalProtein(fetchedGoal.protein_target_g.toString());
      setGoalCarbs(fetchedGoal.carbs_target_g.toString());
      setGoalFat(fetchedGoal.fat_target_g.toString());
      setGoalWater(fetchedGoal.water_target_ml.toString());

      // 2. Fetch logged meals & summary
      const fetchedSummary = await NutritionService.fetchDailyNutritionSummary(userId, targetDate);
      setSummary(fetchedSummary);

      const fetchedLogs = await NutritionService.fetchNutritionLogsForDate(userId, targetDate);
      setLogs(fetchedLogs);

      // 3. Fetch water logs
      const fetchedWater = await NutritionService.fetchWaterLogs(userId, targetDate);
      setWaterLogs(fetchedWater);
    } catch (e) {
      console.error('[NutritionScreen] Failed loading daily nutrition metrics:', e);
      Alert.alert('Load Error', 'Could not load today’s logs. Please try again.');
    } finally {
      setIsPageLoading(false);
      setIsRefreshing(false);
    }
  }, [userId, profile]);

  // Load data on mount or when active date / user changes
  useEffect(() => {
    if (userId) {
      setTimeout(() => {
        loadDailyData(selectedDate);
      }, 0);
    }
  }, [userId, selectedDate, loadDailyData]);

  // Pull-to-refresh trigger
  const handleRefresh = () => {
    setIsRefreshing(true);
    loadDailyData(selectedDate, true);
  };

  // Switch active date selector
  const handleDateSelect = (dateStr: string) => {
    setSelectedDate(dateStr);
  };

  // Water calculations
  const totalWaterLoggedMl = waterLogs.reduce((sum, log) => sum + log.amount_ml, 0);

  const handleAddWater = async (amountMl: number) => {
    if (!userId) return;
    try {
      const success = await NutritionService.logWater(userId, amountMl, selectedDate);
      if (success) {
        // Optimistic load
        loadDailyData(selectedDate, true);
      } else {
        Alert.alert('Hydration Error', 'Failed to log water intake.');
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteWater = async (logId: string) => {
    if (!userId) return;
    try {
      const success = await NutritionService.deleteWaterLog(userId, logId);
      if (success) {
        loadDailyData(selectedDate, true);
      } else {
        Alert.alert('Error', 'Could not delete water log entry.');
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Food deletion handler
  const handleDeleteFoodLog = async (logId: string) => {
    if (!userId) return;
    Alert.alert('Delete Entry', 'Are you sure you want to remove this logged food?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const success = await NutritionService.deleteFoodLog(userId, logId);
          if (success) {
            loadDailyData(selectedDate, true);
          } else {
            Alert.alert('Delete Error', 'Could not delete food item from log.');
          }
        },
      },
    ]);
  };

  // Catalog search trigger (Debounced or instant response)
  const handleFoodSearch = async (text: string) => {
    setSearchQuery(text);
    setIsSearchingFood(true);
    try {
      const results = await NutritionService.searchFoodItems(text);
      setSearchResults(results);
    } catch (e) {
      console.error(e);
    } finally {
      setIsSearchingFood(false);
    }
  };

  // Initialize search catalog trigger on mount / search dialog open
  useEffect(() => {
    if (isAddModalVisible && activeModalTab === 'search' && searchQuery === '') {
      setTimeout(() => {
        handleFoodSearch('');
      }, 0);
    }
  }, [isAddModalVisible, activeModalTab, searchQuery]);

  // Log food submission handler
  const handleLogFoodItem = async () => {
    if (!userId || !selectedFoodForLog) return;
    const grams = parseFloat(logWeightG);
    if (isNaN(grams) || grams <= 0) {
      Alert.alert('Invalid Portion', 'Please enter a valid weight in grams.');
      return;
    }

    setIsSubmittingLog(true);
    try {
      const success = await NutritionService.logFoodItem({
        userId,
        foodItem: selectedFoodForLog,
        quantityG: grams,
        mealType: selectedMealTypeForLog,
        dateStr: selectedDate,
        notes: logFoodNotes.trim() || undefined,
      });

      if (success) {
        setIsAddModalVisible(false);
        setSelectedFoodForLog(null);
        setLogWeightG('100');
        setLogFoodNotes('');
        setSearchQuery('');
        loadDailyData(selectedDate, true);
      } else {
        Alert.alert('Logging Error', 'Failed to save food log to database.');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmittingLog(false);
    }
  };

  // Custom food submission handler
  const handleLogCustomFood = async () => {
    if (!userId) return;
    const name = customFoodName.trim();
    if (!name) {
      Alert.alert('Required Field', 'Please enter a food name.');
      return;
    }
    const kcal = parseFloat(customCalories);
    const p = parseFloat(customProtein) || 0;
    const c = parseFloat(customCarbs) || 0;
    const f = parseFloat(customFat) || 0;
    const weight = parseFloat(customWeight) || 100;

    if (isNaN(kcal) || kcal < 0) {
      Alert.alert('Invalid Calories', 'Please enter calories.');
      return;
    }

    setIsSubmittingLog(true);
    try {
      const success = await NutritionService.logCustomFood({
        userId,
        foodName: name,
        calories: kcal,
        proteinG: p,
        carbsG: c,
        fatG: f,
        quantityG: weight,
        mealType: selectedMealTypeForLog,
        dateStr: selectedDate,
      });

      if (success) {
        setIsAddModalVisible(false);
        setCustomFoodName('');
        setCustomCalories('');
        setCustomProtein('');
        setCustomCarbs('');
        setCustomFat('');
        setCustomWeight('100');
        loadDailyData(selectedDate, true);
      } else {
        Alert.alert('Logging Error', 'Could not save custom food item.');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmittingLog(false);
    }
  };

  // Goal submission handler
  const handleSaveGoal = async () => {
    if (!userId) return;
    const kcal = parseInt(goalCalories);
    const p = parseFloat(goalProtein);
    const c = parseFloat(goalCarbs);
    const f = parseFloat(goalFat);
    const waterMl = parseInt(goalWater);

    if (isNaN(kcal) || kcal <= 0 || isNaN(p) || isNaN(c) || isNaN(f) || isNaN(waterMl) || waterMl <= 0) {
      Alert.alert('Validation Error', 'Please enter valid targets.');
      return;
    }

    setIsSubmittingGoal(true);
    try {
      const success = await NutritionService.updateNutritionGoal({
        userId,
        calorieTarget: kcal,
        proteinTargetG: p,
        carbsTargetG: c,
        fatTargetG: f,
        waterTargetMl: waterMl,
        dateStr: selectedDate,
      });

      if (success) {
        setIsGoalModalVisible(false);
        loadDailyData(selectedDate, true);
      } else {
        Alert.alert('Error', 'Could not update goals. Please try again.');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmittingGoal(false);
    }
  };

  // Open Log Modal helper
  const openAddFoodForMeal = (type: NutritionService.MealType) => {
    setSelectedMealTypeForLog(type);
    setIsAddModalVisible(true);
  };

  // Render food rows inside accordion
  const getLogsForMealGroup = (types: NutritionService.MealType[]) => {
    return logs.filter(log => types.includes(log.meal_type));
  };

  const getMealGroupCalories = (types: NutritionService.MealType[]) => {
    return getLogsForMealGroup(types).reduce((sum, log) => sum + log.calories, 0);
  };

  const toggleAccordion = (section: string) => {
    setExpandedMeals(prev => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  // Quick calorie balance stats
  const loggedCalories = Math.round(summary.total_calories);
  const targetCalories = goal.calorie_target;
  const remainingCalories = targetCalories - loggedCalories;
  const calPercent = Math.min(100, Math.round((loggedCalories / targetCalories) * 100)) || 0;

  // Macros percentages
  const protPercent = Math.min(100, Math.round((summary.total_protein_g / goal.protein_target_g) * 100)) || 0;
  const carbPercent = Math.min(100, Math.round((summary.total_carbs_g / goal.carbs_target_g) * 100)) || 0;
  const fatPercent = Math.min(100, Math.round((summary.total_fat_g / goal.fat_target_g) * 100)) || 0;

  if (isPageLoading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Syncing nutrition data...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Horizontal Date Selection Bar */}
      <View style={styles.dateSelectorContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dateScroll}>
          {dateStrip.map(d => {
            const isSelected = selectedDate === d.dateStr;
            return (
              <TouchableOpacity
                key={d.dateStr}
                style={[
                  styles.dateBtn,
                  isSelected && styles.dateBtnSelected,
                ]}
                onPress={() => handleDateSelect(d.dateStr)}
              >
                <Text style={[styles.dateDayLabel, isSelected && styles.dateTextSelected]}>{d.dayLabel}</Text>
                <Text style={[styles.dateDayNum, isSelected && styles.dateTextSelected]}>{d.dayNum}</Text>
                {d.isToday && <View style={[styles.todayIndicator, isSelected && styles.todayIndicatorSelected]} />}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={Colors.primary} />
        }
      >
        {/* Calories Bento Card */}
        <View style={styles.summaryBento}>
          <View style={styles.calRow}>
            <View style={styles.calRingCol}>
              {/* Custom graphical representation of calorie completion */}
              <View style={styles.calRingInner}>
                <Text style={styles.calLoggedNum}>{loggedCalories}</Text>
                <Text style={styles.calTargetLabel}>/ {targetCalories} kcal</Text>
              </View>
            </View>

            <View style={styles.calStatsCol}>
              <Text style={styles.remainingTitle}>
                {remainingCalories >= 0 ? 'Remaining' : 'Over Target'}
              </Text>
              <Text style={[styles.remainingNum, remainingCalories < 0 && styles.negativeCalText]}>
                {Math.abs(remainingCalories)} kcal
              </Text>
              <View style={styles.progressContainer}>
                <View style={styles.progressBarBg}>
                  <View style={[styles.progressBarFill, { width: `${calPercent}%` }]} />
                </View>
                <Text style={styles.percentText}>{calPercent}% completed</Text>
              </View>
              <TouchableOpacity style={styles.editGoalBtn} onPress={() => setIsGoalModalVisible(true)}>
                <Ionicons name="cog-outline" size={14} color={Colors.primary} />
                <Text style={styles.editGoalText}>Edit Goal</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Macro Mini Capsules Grid */}
          <View style={styles.macroCapsules}>
            {/* Protein */}
            <View style={styles.macroPill}>
              <View style={styles.pillMeta}>
                <Text style={styles.macroPillName}>Protein</Text>
                <Text style={styles.macroPillVal}>{Math.round(summary.total_protein_g)}g / {goal.protein_target_g}g</Text>
              </View>
              <View style={styles.pillBarBg}>
                <View
                  style={[
                    styles.pillBarFill,
                    {
                      backgroundColor: Colors.primaryContainer,
                      width: `${protPercent}%`,
                    },
                  ]}
                />
              </View>
            </View>

            {/* Carbs */}
            <View style={styles.macroPill}>
              <View style={styles.pillMeta}>
                <Text style={styles.macroPillName}>Carbs</Text>
                <Text style={styles.macroPillVal}>{Math.round(summary.total_carbs_g)}g / {goal.carbs_target_g}g</Text>
              </View>
              <View style={styles.pillBarBg}>
                <View
                  style={[
                    styles.pillBarFill,
                    {
                      backgroundColor: Colors.secondaryContainer,
                      width: `${carbPercent}%`,
                    },
                  ]}
                />
              </View>
            </View>

            {/* Fat */}
            <View style={styles.macroPill}>
              <View style={styles.pillMeta}>
                <Text style={styles.macroPillName}>Fat</Text>
                <Text style={styles.macroPillVal}>{Math.round(summary.total_fat_g)}g / {goal.fat_target_g}g</Text>
              </View>
              <View style={styles.pillBarBg}>
                <View
                  style={[
                    styles.pillBarFill,
                    {
                      backgroundColor: Colors.tertiaryContainer,
                      width: `${fatPercent}%`,
                    },
                  ]}
                />
              </View>
            </View>
          </View>
        </View>

        {/* Water Intake tracking */}
        <View style={styles.waterCard}>
          <View style={styles.waterHeader}>
            <View style={styles.waterInfo}>
              <Text style={styles.sectionTitle}>
                <Ionicons name="water" size={18} color="#60a5fa" /> Water Intake
              </Text>
              <Text style={styles.waterStatsText}>
                {totalWaterLoggedMl} / {goal.water_target_ml} ml logged
              </Text>
            </View>
            <View style={styles.quickAddWaterGrid}>
              <TouchableOpacity style={styles.waterBtn} onPress={() => handleAddWater(250)}>
                <Text style={styles.waterBtnText}>+250</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.waterBtn} onPress={() => handleAddWater(500)}>
                <Text style={styles.waterBtnText}>+500</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.waterBtn} onPress={() => handleAddWater(750)}>
                <Text style={styles.waterBtnText}>+750</Text>
              </TouchableOpacity>
            </View>
          </View>
          
          <View style={[styles.progressBarBg, { marginVertical: Spacing.sm }]}>
            <View
              style={[
                styles.progressBarFill,
                {
                  backgroundColor: '#60a5fa',
                  width: `${Math.min(100, (totalWaterLoggedMl / goal.water_target_ml) * 100)}%`,
                },
              ]}
            />
          </View>

          {/* List of water items logged */}
          {waterLogs.length > 0 && (
            <View style={styles.waterLogsList}>
              {waterLogs.map(w => (
                <View key={w.id} style={styles.waterLogItem}>
                  <Text style={styles.waterLogTime}>
                    {new Date(w.logged_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                  <Text style={styles.waterLogAmount}>{w.amount_ml} ml</Text>
                  <TouchableOpacity onPress={() => handleDeleteWater(w.id)}>
                    <Ionicons name="trash-outline" size={14} color={Colors.error} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Meal Categories */}
        <View style={styles.mealSectionsWrapper}>
          {/* Meal occasions grouped to save vertical space */}
          {[
            {
              id: 'breakfast',
              title: 'Breakfast',
              types: ['breakfast'] as NutritionService.MealType[],
              icon: 'sunny-outline',
            },
            {
              id: 'lunch',
              title: 'Lunch',
              types: ['lunch'] as NutritionService.MealType[],
              icon: 'restaurant-outline',
            },
            {
              id: 'dinner',
              title: 'Dinner',
              types: ['dinner'] as NutritionService.MealType[],
              icon: 'moon-outline',
            },
            {
              id: 'snacks',
              title: 'Snacks',
              types: ['morning_snack', 'afternoon_snack', 'evening_snack'] as NutritionService.MealType[],
              icon: 'cafe-outline',
            },
            {
              id: 'other',
              title: 'Pre/Post Workout & Other',
              types: ['pre_workout', 'post_workout', 'other'] as NutritionService.MealType[],
              icon: 'fitness-outline',
            },
          ].map(section => {
            const isExpanded = expandedMeals[section.id];
            const sectionLogs = getLogsForMealGroup(section.types);
            const sectionCals = Math.round(getMealGroupCalories(section.types));

            return (
              <View key={section.id} style={styles.accordionCard}>
                {/* Header row */}
                <TouchableOpacity
                  style={styles.accordionHeader}
                  onPress={() => toggleAccordion(section.id)}
                  activeOpacity={0.8}
                >
                  <View style={styles.accordionHeaderLeft}>
                    <Ionicons name={section.icon as any} size={18} color={Colors.primary} style={{ marginRight: 8 }} />
                    <Text style={styles.accordionTitle}>{section.title}</Text>
                  </View>
                  <View style={styles.accordionHeaderRight}>
                    <Text style={styles.accordionCalsText}>{sectionCals} kcal</Text>
                    <Ionicons
                      name={isExpanded ? 'chevron-up' : 'chevron-down'}
                      size={16}
                      color={Colors.onSurfaceVariant}
                      style={{ marginLeft: 8 }}
                    />
                  </View>
                </TouchableOpacity>

                {isExpanded && (
                  <View style={styles.accordionContent}>
                    {/* Logged item list */}
                    {sectionLogs.length > 0 ? (
                      <View style={styles.loggedMealsList}>
                        {sectionLogs.map(log => {
                          const foodName = log.food_items?.name || log.custom_food_name || 'Logged Item';
                          const brand = log.food_items?.brand_name || 'Custom';
                          return (
                            <View key={log.id} style={styles.foodRow}>
                              <View style={styles.foodInfo}>
                                <Text style={styles.foodNameText} numberOfLines={1}>
                                  {foodName}
                                </Text>
                                <Text style={styles.foodMetaText}>
                                  {brand} • {log.quantity_g}g • P:{Math.round(log.protein_g)}g C:{Math.round(log.carbs_g)}g F:{Math.round(log.fat_g)}g
                                </Text>
                              </View>
                              <View style={styles.foodRight}>
                                <Text style={styles.foodCals}>{Math.round(log.calories)} kcal</Text>
                                <TouchableOpacity
                                  style={styles.foodDeleteBtn}
                                  onPress={() => handleDeleteFoodLog(log.id)}
                                >
                                  <Ionicons name="trash-outline" size={14} color={Colors.error} />
                                </TouchableOpacity>
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    ) : (
                      <View style={styles.emptyMealState}>
                        <Text style={styles.emptyMealText}>No food items logged yet.</Text>
                      </View>
                    )}

                    {/* Add Food trigger */}
                    <TouchableOpacity
                      style={styles.addFoodTriggerBtn}
                      onPress={() => openAddFoodForMeal(section.types[0])}
                    >
                      <Ionicons name="add-circle-outline" size={16} color={Colors.primary} />
                      <Text style={styles.addFoodTriggerText}>Add Food to {section.title}</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* ==================== ADD FOOD DIALOG MODAL ==================== */}
      <Modal visible={isAddModalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBg}
        >
          <View style={styles.modalContent}>
            {/* Top Modal Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Log Food ({selectedMealTypeForLog.replace('_', ' ')})
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setIsAddModalVisible(false);
                  setSelectedFoodForLog(null);
                }}
              >
                <Ionicons name="close" size={24} color={Colors.onSurface} />
              </TouchableOpacity>
            </View>

            {/* Modal Tabs */}
            <View style={styles.modalTabs}>
              <TouchableOpacity
                style={[
                  styles.modalTab,
                  activeModalTab === 'search' && styles.modalTabActive,
                ]}
                onPress={() => {
                  setActiveModalTab('search');
                  setSelectedFoodForLog(null);
                }}
              >
                <Text
                  style={[
                    styles.modalTabText,
                    activeModalTab === 'search' && styles.modalTabTextActive,
                  ]}
                >
                  Search Catalog
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalTab,
                  activeModalTab === 'custom' && styles.modalTabActive,
                ]}
                onPress={() => {
                  setActiveModalTab('custom');
                  setSelectedFoodForLog(null);
                }}
              >
                <Text
                  style={[
                    styles.modalTabText,
                    activeModalTab === 'custom' && styles.modalTabTextActive,
                  ]}
                >
                  Custom Entry
                </Text>
              </TouchableOpacity>
            </View>

            {activeModalTab === 'search' ? (
              <View style={styles.tabContentArea}>
                {selectedFoodForLog ? (
                  /* Expanded portion input view */
                  <ScrollView style={styles.expandedLogContainer} keyboardShouldPersistTaps="handled">
                    <TouchableOpacity
                      style={styles.backToSearchBtn}
                      onPress={() => setSelectedFoodForLog(null)}
                    >
                      <Ionicons name="arrow-back" size={16} color={Colors.primary} />
                      <Text style={styles.backToSearchText}>Back to search</Text>
                    </TouchableOpacity>

                    <Text style={styles.expandedFoodName}>{selectedFoodForLog.name}</Text>
                    <Text style={styles.expandedFoodBrand}>{selectedFoodForLog.brand_name || 'System Catalog'}</Text>

                    {/* Real-time recalculated macros visual display */}
                    {(() => {
                      const inputG = parseFloat(logWeightG) || 0;
                      const multiplier = inputG / 100.0;
                      const cal = Math.round(selectedFoodForLog.calories_per_100g * multiplier);
                      const prot = Math.round(selectedFoodForLog.protein_g_per_100g * multiplier * 10) / 10;
                      const carb = Math.round(selectedFoodForLog.carbs_g_per_100g * multiplier * 10) / 10;
                      const fat = Math.round(selectedFoodForLog.fat_g_per_100g * multiplier * 10) / 10;

                      return (
                        <View style={styles.macroRecalcGrid}>
                          <View style={styles.recalcBlock}>
                            <Text style={styles.recalcValText}>{cal}</Text>
                            <Text style={styles.recalcLabelText}>Calories</Text>
                          </View>
                          <View style={[styles.recalcBlock, { borderColor: Colors.primaryContainer }]}>
                            <Text style={styles.recalcValText}>{prot}g</Text>
                            <Text style={styles.recalcLabelText}>Protein</Text>
                          </View>
                          <View style={[styles.recalcBlock, { borderColor: Colors.secondaryContainer }]}>
                            <Text style={styles.recalcValText}>{carb}g</Text>
                            <Text style={styles.recalcLabelText}>Carbs</Text>
                          </View>
                          <View style={[styles.recalcBlock, { borderColor: Colors.tertiaryContainer }]}>
                            <Text style={styles.recalcValText}>{fat}g</Text>
                            <Text style={styles.recalcLabelText}>Fats</Text>
                          </View>
                        </View>
                      );
                    })()}

                    {/* Inputs */}
                    <Text style={styles.inputTitleLabel}>Portion Size (grams / ml)</Text>
                    <TextInput
                      style={styles.dialogTextInput}
                      value={logWeightG}
                      onChangeText={setLogWeightG}
                      placeholder="e.g. 150"
                      keyboardType="numeric"
                      placeholderTextColor={Colors.outline}
                    />

                    <Text style={styles.inputTitleLabel}>Notes (optional)</Text>
                    <TextInput
                      style={styles.dialogTextInput}
                      value={logFoodNotes}
                      onChangeText={setLogFoodNotes}
                      placeholder="e.g. Added a pinch of sea salt"
                      placeholderTextColor={Colors.outline}
                    />

                    {isSubmittingLog ? (
                      <ActivityIndicator size="small" color={Colors.primary} style={{ marginTop: Spacing.md }} />
                    ) : (
                      <TouchableOpacity style={styles.submitLogBtn} onPress={handleLogFoodItem}>
                        <Text style={styles.submitLogBtnText}>Log to Daily Food Intake</Text>
                      </TouchableOpacity>
                    )}
                  </ScrollView>
                ) : (
                  /* Food catalog list view */
                  <View style={{ flex: 1 }}>
                    <View style={styles.searchBarWrapper}>
                      <Ionicons name="search" size={16} color={Colors.outline} style={{ marginRight: 8 }} />
                      <TextInput
                        style={styles.searchInput}
                        value={searchQuery}
                        onChangeText={handleFoodSearch}
                        placeholder="Search standard chicken, oats, rice..."
                        placeholderTextColor={Colors.outline}
                        autoFocus
                      />
                    </View>

                    {isSearchingFood ? (
                      <ActivityIndicator color={Colors.primary} style={{ marginTop: 24 }} />
                    ) : (
                      <ScrollView style={styles.searchResultsScroll} keyboardShouldPersistTaps="handled">
                        {searchResults.length > 0 ? (
                          searchResults.map(food => (
                            <TouchableOpacity
                              key={food.id}
                              style={styles.searchFoodResultRow}
                              onPress={() => {
                                setSelectedFoodForLog(food);
                                if (food.serving_size_g) {
                                  setLogWeightG(food.serving_size_g.toString());
                                } else {
                                  setLogWeightG('100');
                                }
                              }}
                            >
                              <View style={styles.searchResultInfo}>
                                <Text style={styles.searchResultName}>{food.name}</Text>
                                <Text style={styles.searchResultBrand}>{food.brand_name || 'System'}</Text>
                              </View>
                              <View style={styles.searchResultMacros}>
                                <Text style={styles.searchResultKcal}>{Math.round(food.calories_per_100g)} kcal</Text>
                                <Text style={styles.searchResultSub}>per 100g</Text>
                              </View>
                            </TouchableOpacity>
                          ))
                        ) : (
                          <View style={styles.noSearchState}>
                            <Text style={styles.noSearchText}>No standard food items found.</Text>
                            <TouchableOpacity
                              style={styles.quickAddCustomSwitchBtn}
                              onPress={() => setActiveModalTab('custom')}
                            >
                              <Text style={styles.quickAddCustomSwitchText}>Add Custom Food Details Instead</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </ScrollView>
                    )}
                  </View>
                )}
              </View>
            ) : (
              /* Custom food entry view */
              <ScrollView style={styles.customFoodScroll} keyboardShouldPersistTaps="handled">
                <Text style={styles.inputTitleLabel}>Food Name</Text>
                <TextInput
                  style={styles.dialogTextInput}
                  value={customFoodName}
                  onChangeText={setCustomFoodName}
                  placeholder="e.g. Protein Pancake"
                  placeholderTextColor={Colors.outline}
                />

                <Text style={styles.inputTitleLabel}>Calories (kcal)</Text>
                <TextInput
                  style={styles.dialogTextInput}
                  value={customCalories}
                  onChangeText={setCustomCalories}
                  placeholder="e.g. 350"
                  keyboardType="numeric"
                  placeholderTextColor={Colors.outline}
                />

                <View style={styles.threeInputsRow}>
                  <View style={styles.splitInputCol}>
                    <Text style={styles.inputTitleLabel}>Protein (g)</Text>
                    <TextInput
                      style={styles.dialogTextInput}
                      value={customProtein}
                      onChangeText={setCustomProtein}
                      placeholder="g"
                      keyboardType="numeric"
                      placeholderTextColor={Colors.outline}
                    />
                  </View>
                  <View style={styles.splitInputCol}>
                    <Text style={styles.inputTitleLabel}>Carbs (g)</Text>
                    <TextInput
                      style={styles.dialogTextInput}
                      value={customCarbs}
                      onChangeText={setCustomCarbs}
                      placeholder="g"
                      keyboardType="numeric"
                      placeholderTextColor={Colors.outline}
                    />
                  </View>
                  <View style={styles.splitInputCol}>
                    <Text style={styles.inputTitleLabel}>Fat (g)</Text>
                    <TextInput
                      style={styles.dialogTextInput}
                      value={customFat}
                      onChangeText={setCustomFat}
                      placeholder="g"
                      keyboardType="numeric"
                      placeholderTextColor={Colors.outline}
                    />
                  </View>
                </View>

                <Text style={styles.inputTitleLabel}>Portion Weight (g, optional)</Text>
                <TextInput
                  style={styles.dialogTextInput}
                  value={customWeight}
                  onChangeText={setCustomWeight}
                  placeholder="e.g. 100"
                  keyboardType="numeric"
                  placeholderTextColor={Colors.outline}
                />

                {isSubmittingLog ? (
                  <ActivityIndicator size="small" color={Colors.primary} style={{ marginTop: Spacing.md }} />
                ) : (
                  <TouchableOpacity style={styles.submitLogBtn} onPress={handleLogCustomFood}>
                    <Text style={styles.submitLogBtnText}>Log Custom Food</Text>
                  </TouchableOpacity>
                )}
              </ScrollView>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ==================== EDIT GOAL DIALOG MODAL ==================== */}
      <Modal visible={isGoalModalVisible} animationType="fade" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBg}
        >
          <View style={[styles.modalContent, { maxHeight: '60%' }]}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Set Daily Targets</Text>
              <TouchableOpacity onPress={() => setIsGoalModalVisible(false)}>
                <Ionicons name="close" size={24} color={Colors.onSurface} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.goalEditorScroll} keyboardShouldPersistTaps="handled">
              <Text style={styles.inputTitleLabel}>Daily Calorie Budget (kcal)</Text>
              <TextInput
                style={styles.dialogTextInput}
                value={goalCalories}
                onChangeText={setGoalCalories}
                keyboardType="numeric"
                placeholderTextColor={Colors.outline}
              />

              <View style={styles.threeInputsRow}>
                <View style={styles.splitInputCol}>
                  <Text style={styles.inputTitleLabel}>Protein (g)</Text>
                  <TextInput
                    style={styles.dialogTextInput}
                    value={goalProtein}
                    onChangeText={setGoalProtein}
                    keyboardType="numeric"
                    placeholderTextColor={Colors.outline}
                  />
                </View>
                <View style={styles.splitInputCol}>
                  <Text style={styles.inputTitleLabel}>Carbohydrates (g)</Text>
                  <TextInput
                    style={styles.dialogTextInput}
                    value={goalCarbs}
                    onChangeText={setGoalCarbs}
                    keyboardType="numeric"
                    placeholderTextColor={Colors.outline}
                  />
                </View>
                <View style={styles.splitInputCol}>
                  <Text style={styles.inputTitleLabel}>Fats (g)</Text>
                  <TextInput
                    style={styles.dialogTextInput}
                    value={goalFat}
                    onChangeText={setGoalFat}
                    keyboardType="numeric"
                    placeholderTextColor={Colors.outline}
                  />
                </View>
              </View>

              <Text style={styles.inputTitleLabel}>Water Intake Target (ml)</Text>
              <TextInput
                style={styles.dialogTextInput}
                value={goalWater}
                onChangeText={setGoalWater}
                keyboardType="numeric"
                placeholderTextColor={Colors.outline}
              />

              {isSubmittingGoal ? (
                <ActivityIndicator size="small" color={Colors.primary} style={{ marginTop: Spacing.md }} />
              ) : (
                <TouchableOpacity style={styles.submitLogBtn} onPress={handleSaveGoal}>
                  <Text style={styles.submitLogBtnText}>Apply Targets</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    ...Typography.bodyMd,
    color: Colors.onSurfaceVariant,
    marginTop: Spacing.md,
  },
  dateSelectorContainer: {
    backgroundColor: Colors.surfaceContainerLow,
    borderBottomWidth: 1,
    borderBottomColor: Colors.outlineVariant,
    paddingVertical: Spacing.sm,
  },
  dateScroll: {
    paddingHorizontal: Spacing.containerMargin,
    gap: Spacing.sm,
  },
  dateBtn: {
    width: 52,
    height: 64,
    borderRadius: BorderRadius.md,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dateBtnSelected: {
    backgroundColor: Colors.glassBackground,
    borderColor: Colors.primary,
  },
  dateDayLabel: {
    ...Typography.labelMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    textTransform: 'uppercase',
  },
  dateDayNum: {
    ...Typography.headlineLgMobile,
    fontSize: 18,
    color: Colors.onSurface,
    marginTop: 2,
  },
  dateTextSelected: {
    color: Colors.primary,
  },
  todayIndicator: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.outline,
    marginTop: 4,
  },
  todayIndicatorSelected: {
    backgroundColor: Colors.primary,
  },
  scrollContainer: {
    paddingHorizontal: Spacing.containerMargin,
    paddingTop: Spacing.md,
    paddingBottom: 100,
  },
  summaryBento: {
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  calRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  calRingCol: {
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 6,
    borderColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  calRingInner: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  calLoggedNum: {
    ...Typography.statsNum,
    fontSize: 22,
    lineHeight: 26,
    color: Colors.onSurface,
  },
  calTargetLabel: {
    ...Typography.labelMd,
    fontSize: 10,
    color: Colors.onSurfaceVariant,
  },
  calStatsCol: {
    flex: 1,
  },
  remainingTitle: {
    ...Typography.labelMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    textTransform: 'uppercase',
  },
  remainingNum: {
    ...Typography.displayLg,
    fontSize: 26,
    lineHeight: 32,
    color: Colors.secondary,
    marginVertical: 2,
  },
  negativeCalText: {
    color: Colors.error,
  },
  progressContainer: {
    marginTop: 4,
  },
  progressBarBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.surfaceContainerHighest,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.secondaryContainer,
    borderRadius: 3,
  },
  percentText: {
    ...Typography.labelMd,
    fontSize: 10,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  editGoalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  editGoalText: {
    ...Typography.labelMd,
    fontSize: 12,
    color: Colors.primary,
    marginLeft: 4,
  },
  macroCapsules: {
    marginTop: Spacing.md,
    gap: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.outlineVariant,
    paddingTop: Spacing.md,
  },
  macroPill: {
    width: '100%',
  },
  pillMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  macroPillName: {
    ...Typography.bodyMd,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.onSurface,
  },
  macroPillVal: {
    ...Typography.bodyMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
  },
  pillBarBg: {
    height: 4,
    backgroundColor: Colors.surfaceContainerHighest,
    borderRadius: 2,
    overflow: 'hidden',
  },
  pillBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  waterCard: {
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  waterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  waterInfo: {
    flex: 1,
  },
  sectionTitle: {
    ...Typography.headlineMd,
    fontSize: 16,
    color: Colors.onSurface,
  },
  waterStatsText: {
    ...Typography.bodyMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  quickAddWaterGrid: {
    flexDirection: 'row',
    gap: 6,
  },
  waterBtn: {
    backgroundColor: Colors.surfaceContainerHigh,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: BorderRadius.default,
  },
  waterBtnText: {
    ...Typography.labelMd,
    fontSize: 11,
    color: Colors.onSurface,
  },
  waterLogsList: {
    marginTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.outlineVariant,
    paddingTop: Spacing.sm,
    gap: 6,
  },
  waterLogItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(96, 165, 250, 0.05)',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: BorderRadius.sm,
  },
  waterLogTime: {
    ...Typography.bodyMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
  },
  waterLogAmount: {
    ...Typography.bodyMd,
    fontSize: 12,
    fontWeight: '600',
    color: '#60a5fa',
  },
  mealSectionsWrapper: {
    gap: Spacing.sm,
  },
  accordionCard: {
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
  },
  accordionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.surfaceContainerLow,
  },
  accordionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  accordionTitle: {
    ...Typography.headlineMd,
    fontSize: 15,
    color: Colors.onSurface,
  },
  accordionHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  accordionCalsText: {
    ...Typography.bodyMd,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  accordionContent: {
    padding: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.outlineVariant,
  },
  loggedMealsList: {
    gap: Spacing.sm,
  },
  foodRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.outlineVariant,
  },
  foodInfo: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  foodNameText: {
    ...Typography.bodyLg,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.onSurface,
  },
  foodMetaText: {
    ...Typography.bodyMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  foodRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  foodCals: {
    ...Typography.bodyMd,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.onSurface,
  },
  foodDeleteBtn: {
    padding: 4,
  },
  emptyMealState: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  emptyMealText: {
    ...Typography.bodyMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
  },
  addFoodTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.md,
    backgroundColor: Colors.surfaceContainerHighest,
    paddingVertical: 10,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
  },
  addFoodTriggerText: {
    ...Typography.labelMd,
    fontSize: 12,
    color: Colors.primary,
    marginLeft: 6,
  },
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    maxHeight: '90%',
    paddingBottom: Spacing.xl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.outlineVariant,
  },
  modalTitle: {
    ...Typography.headlineMd,
    fontSize: 16,
    color: Colors.onSurface,
  },
  modalTabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: Colors.outlineVariant,
  },
  modalTab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalTabActive: {
    borderBottomWidth: 2,
    borderBottomColor: Colors.primary,
  },
  modalTabText: {
    ...Typography.labelMd,
    fontSize: 13,
    color: Colors.onSurfaceVariant,
  },
  modalTabTextActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
  tabContentArea: {
    flex: 1,
    padding: Spacing.md,
  },
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainerHigh,
    borderRadius: BorderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    marginBottom: Spacing.md,
  },
  searchInput: {
    flex: 1,
    color: Colors.onSurface,
    ...Typography.bodyMd,
    fontSize: 14,
    padding: 0,
  },
  searchResultsScroll: {
    maxHeight: 400,
  },
  searchFoodResultRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.outlineVariant,
  },
  searchResultInfo: {
    flex: 1,
  },
  searchResultName: {
    ...Typography.bodyLg,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.onSurface,
  },
  searchResultBrand: {
    ...Typography.bodyMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  searchResultMacros: {
    alignItems: 'flex-end',
  },
  searchResultKcal: {
    ...Typography.bodyMd,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primary,
  },
  searchResultSub: {
    ...Typography.bodyMd,
    fontSize: 10,
    color: Colors.onSurfaceVariant,
  },
  noSearchState: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
  },
  noSearchText: {
    ...Typography.bodyMd,
    color: Colors.onSurfaceVariant,
    marginBottom: Spacing.md,
  },
  quickAddCustomSwitchBtn: {
    backgroundColor: Colors.surfaceContainerHigh,
    borderWidth: 1,
    borderColor: Colors.primary,
    paddingVertical: 8,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  quickAddCustomSwitchText: {
    ...Typography.labelMd,
    fontSize: 12,
    color: Colors.primary,
  },
  expandedLogContainer: {
    flex: 1,
  },
  backToSearchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  backToSearchText: {
    ...Typography.labelMd,
    fontSize: 12,
    color: Colors.primary,
    marginLeft: 4,
  },
  expandedFoodName: {
    ...Typography.headlineMd,
    fontSize: 18,
    color: Colors.onSurface,
  },
  expandedFoodBrand: {
    ...Typography.bodyMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
    marginBottom: Spacing.md,
  },
  macroRecalcGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  recalcBlock: {
    flex: 1,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
  },
  recalcValText: {
    ...Typography.statsNum,
    fontSize: 16,
    color: Colors.onSurface,
  },
  recalcLabelText: {
    ...Typography.labelMd,
    fontSize: 10,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  inputTitleLabel: {
    ...Typography.labelMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
    marginBottom: 6,
  },
  dialogTextInput: {
    backgroundColor: Colors.surfaceContainerHigh,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    color: Colors.onSurface,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: Spacing.md,
  },
  submitLogBtn: {
    backgroundColor: Colors.primaryContainer,
    borderRadius: BorderRadius.md,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  submitLogBtnText: {
    ...Typography.labelMd,
    fontSize: 14,
    color: Colors.onPrimaryContainer,
    fontWeight: '700',
  },
  customFoodScroll: {
    padding: Spacing.md,
  },
  threeInputsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  splitInputCol: {
    flex: 1,
  },
  goalEditorScroll: {
    padding: Spacing.md,
  },
});
