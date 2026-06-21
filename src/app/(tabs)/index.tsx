import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Platform,
  RefreshControl,
  Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../../store/useAuthStore';
import { supabase } from '../../../services/supabase';
import { Colors } from '../../../theme/colors';
import { Spacing, BorderRadius } from '../../../theme/spacing';
import { Typography } from '../../../theme/typography';

// ─── Pulsing Skeleton Card Component ───────────────────────────────────────
function SkeletonCard({ style }: { style?: any }) {
  const [pulseAnim] = useState(() => new Animated.Value(0.35));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.7,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.35,
          duration: 900,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View
      style={[
        styles.skeletonCard,
        { opacity: pulseAnim },
        style,
      ]}
    />
  );
}

// ─── Types for Dashboard Data ──────────────────────────────────────────────
interface WeekdayIndicator {
  day: string;
  completed: boolean;
}

interface TodayWorkoutData {
  id: string;
  name: string;
  duration: string;
  exercisesCount: number;
}

interface NextWorkoutData {
  name: string;
  day: string;
}

interface WeeklySummaryData {
  totalVolume: number;
  totalMinutes: number;
  avgDifficulty: string;
}

interface DashboardState {
  firstName: string;
  dailyCalories: number;
  targetCalories: number;
  currentWeight: number;
  streakDays: number;
  todayWorkout: TodayWorkoutData | null;
  nextWorkout: NextWorkoutData | null;
  weeklyDays: WeekdayIndicator[];
  weeklySummary: WeeklySummaryData;
}

export default function DashboardScreen() {
  const router = useRouter();
  const { session, refreshProfile } = useAuthStore();
  const userId = session?.user?.id;

  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [data, setData] = useState<DashboardState>({
    firstName: 'Athlete',
    dailyCalories: 0,
    targetCalories: 2000,
    currentWeight: 70.0,
    streakDays: 0,
    todayWorkout: null,
    nextWorkout: null,
    weeklyDays: [
      { day: 'M', completed: false },
      { day: 'T', completed: false },
      { day: 'W', completed: false },
      { day: 'T', completed: false },
      { day: 'F', completed: false },
      { day: 'S', completed: false },
      { day: 'S', completed: false },
    ],
    weeklySummary: {
      totalVolume: 0,
      totalMinutes: 0,
      avgDifficulty: '0',
    },
  });

  // ─── Data Fetching Sequence ────────────────────────────────────────────────
  const loadDashboardData = useCallback(async (isRefresh = false) => {
    if (!userId) {
      setError('User not authenticated.');
      setIsLoading(false);
      setRefreshing(false);
      return;
    }

    if (!isRefresh) setIsLoading(true);
    setError(null);

    try {
      // 1. Sync User Profile with Auth Store
      await refreshProfile();
      const currentProfile = useAuthStore.getState().profile;
      const firstName = currentProfile?.display_name ? currentProfile.display_name.split(' ')[0] : 'Athlete';
      const streakDays = currentProfile?.current_streak_days || 0;
      const currentWeight = currentProfile?.weight_kg ? Number(currentProfile.weight_kg) : 70.0;
      const targetCalories = currentProfile?.daily_calorie_goal || 2000;

      // 2. Fetch Daily Calories from v_daily_nutrition view
      const todayStr = new Date().toISOString().split('T')[0];
      const { data: nutritionData, error: nutritionErr } = await supabase
        .from('v_daily_nutrition')
        .select('total_calories')
        .eq('user_id', userId)
        .eq('logged_date', todayStr)
        .maybeSingle();

      if (nutritionErr) throw nutritionErr;
      const dailyCalories = nutritionData ? Math.round(Number(nutritionData.total_calories)) : 0;

      // 3. Calculate Monday of current week
      const getMonday = (d: Date) => {
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        const mon = new Date(d.setDate(diff));
        mon.setHours(0, 0, 0, 0);
        return mon;
      };
      const mondayDate = getMonday(new Date());

      // 4. Fetch Weekly Completed Sessions for compliance indicator
      const { data: completedSessions, error: sessionsErr } = await supabase
        .from('workout_sessions')
        .select('started_at')
        .eq('user_id', userId)
        .eq('status', 'completed')
        .is('deleted_at', null)
        .gte('started_at', mondayDate.toISOString());

      if (sessionsErr) throw sessionsErr;

      const weeklyDays: WeekdayIndicator[] = [
        { day: 'M', completed: false },
        { day: 'T', completed: false },
        { day: 'W', completed: false },
        { day: 'T', completed: false },
        { day: 'F', completed: false },
        { day: 'S', completed: false },
        { day: 'S', completed: false },
      ];

      if (completedSessions) {
        completedSessions.forEach((s) => {
          const sessionDay = new Date(s.started_at).getDay(); // Sun=0, Mon=1...
          const weekdaysMapping = [6, 0, 1, 2, 3, 4, 5]; // index mapping: 0 (Sun) -> index 6, 1 (Mon) -> index 0...
          const idx = weekdaysMapping[sessionDay];
          if (weeklyDays[idx]) {
            weeklyDays[idx].completed = true;
          }
        });
      }

      // 5. Fetch Weekly Summary Stats view
      const mondayStr = mondayDate.toISOString().split('T')[0];
      const { data: summaryData, error: summaryErr } = await supabase
        .from('v_weekly_workout_summary')
        .select('total_volume_kg, total_minutes, avg_difficulty')
        .eq('user_id', userId)
        .eq('week_start', mondayStr)
        .maybeSingle();

      if (summaryErr) throw summaryErr;

      const weeklySummary: WeeklySummaryData = summaryData ? {
        totalVolume: Math.round(Number(summaryData.total_volume_kg)),
        totalMinutes: Math.round(Number(summaryData.total_minutes)),
        avgDifficulty: summaryData.avg_difficulty ? Number(summaryData.avg_difficulty).toFixed(1) : '0',
      } : {
        totalVolume: 0,
        totalMinutes: 0,
        avgDifficulty: '0',
      };

      // 6. Fetch Active Workout Plan & Scheduled Workouts
      const { data: activePlan, error: planErr } = await supabase
        .from('workout_plans')
        .select('id, name')
        .eq('created_by', userId)
        .eq('is_active', true)
        .is('deleted_at', null)
        .maybeSingle();

      if (planErr) throw planErr;

      let todayWorkout: TodayWorkoutData | null = null;
      let nextWorkout: NextWorkoutData | null = null;

      if (activePlan) {
        const { data: planDays, error: daysErr } = await supabase
          .from('workout_days')
          .select('id, day_of_week, day_name, is_rest_day')
          .eq('plan_id', activePlan.id)
          .is('deleted_at', null)
          .order('display_order', { ascending: true });

        if (daysErr) throw daysErr;

        if (planDays && planDays.length > 0) {
          const daysOfWeekNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
          const todayName = daysOfWeekNames[new Date().getDay()];

          // Extract today's target workout day
          const todayDay = planDays.find(d => d.day_of_week === todayName || d.day_of_week === 'any');
          if (todayDay && !todayDay.is_rest_day) {
            const { count, error: countErr } = await supabase
              .from('workout_day_exercises')
              .select('*', { count: 'exact', head: true })
              .eq('workout_day_id', todayDay.id);

            if (countErr) throw countErr;

            todayWorkout = {
              id: todayDay.id,
              name: todayDay.day_name || 'Today Focus',
              duration: '45 mins',
              exercisesCount: count || 0,
            };
          }

          // Scan next 7 days for scheduled active workouts
          const todayIdx = new Date().getDay();
          for (let i = 1; i <= 7; i++) {
            const searchIdx = (todayIdx + i) % 7;
            const searchName = daysOfWeekNames[searchIdx];
            const matchDay = planDays.find(d => d.day_of_week === searchName);
            if (matchDay && !matchDay.is_rest_day) {
              const formattedDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
              nextWorkout = {
                name: matchDay.day_name || 'Active Session',
                day: formattedDays[searchIdx],
              };
              break;
            }
          }
        }
      }

      setData({
        firstName,
        dailyCalories,
        targetCalories,
        currentWeight,
        streakDays,
        todayWorkout,
        nextWorkout,
        weeklyDays,
        weeklySummary,
      });
    } catch (e: any) {
      console.error('[DashboardScreen] Load Data Failed:', e);
      setError(e.message || 'Failed to sync athlete dashboard data.');
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, [userId, refreshProfile]);

  useEffect(() => {
    setTimeout(() => {
      loadDashboardData();
    }, 0);
  }, [loadDashboardData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadDashboardData(true);
  }, [loadDashboardData]);

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.skeletonHeader}>
          <SkeletonCard style={{ width: 140, height: 28, marginBottom: 8 }} />
          <SkeletonCard style={{ width: 220, height: 16 }} />
        </View>
        <ScrollView contentContainerStyle={styles.scrollContainer} scrollEnabled={false}>
          <SkeletonCard style={{ height: 120, marginBottom: Spacing.md }} />
          <View style={styles.gridRow}>
            <SkeletonCard style={{ flex: 1, height: 100 }} />
            <SkeletonCard style={{ flex: 1, height: 100 }} />
          </View>
          <SkeletonCard style={{ height: 140, marginTop: Spacing.lg, marginBottom: Spacing.md }} />
          <SkeletonCard style={{ height: 120 }} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={[styles.container, styles.center]}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={48} color={Colors.error} style={styles.errorIcon} />
          <Text style={styles.errorTitle}>Synchronization Error</Text>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => loadDashboardData()}>
            <Text style={styles.retryText}>Retry Synchronization</Text>
            <Ionicons name="refresh" size={16} color={Colors.onSecondary} />
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primary}
            colors={[Colors.primary]}
          />
        }
      >
        {/* Top Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greetingText}>Hello, {data.firstName}!</Text>
            <Text style={styles.subGreeting}>Ready for your training session?</Text>
          </View>
          <TouchableOpacity style={styles.notificationBtn} onPress={() => router.push('/settings')}>
            <Ionicons name="settings-outline" size={22} color={Colors.onSurface} />
          </TouchableOpacity>
        </View>

        {/* Bento Grid Metrics */}
        <View style={styles.bentoGrid}>
          {/* Calorie Card */}
          <View style={styles.bentoCard}>
            <Text style={styles.cardLabel}>Daily Fuel</Text>
            <View style={styles.metricsRow}>
              <Text style={styles.statsNum}>{data.dailyCalories}</Text>
              <Text style={styles.statsUnit}> / {data.targetCalories} kcal</Text>
            </View>
            {/* Progress line */}
            <View style={styles.progressBarBg}>
              <View
                style={[
                  styles.progressBarFill,
                  { width: `${Math.min(100, (data.dailyCalories / data.targetCalories) * 100)}%` },
                ]}
              />
            </View>
          </View>

          <View style={styles.gridRow}>
            {/* Weight Card */}
            <View style={[styles.bentoCard, { flex: 1 }]}>
              <Text style={styles.cardLabel}>Weight</Text>
              <Text style={styles.statsNum}>{data.currentWeight.toFixed(1)}</Text>
              <Text style={styles.cardDetail}>kg current</Text>
            </View>

            {/* Streak Card */}
            <View style={[styles.bentoCard, { flex: 1, backgroundColor: 'rgba(255, 185, 95, 0.08)' }]}>
              <View style={styles.streakLabelRow}>
                <Text style={[styles.cardLabel, { color: Colors.tertiary }]}>Streak</Text>
                <Ionicons name="flame" size={16} color={Colors.tertiary} />
              </View>
              <Text style={[styles.statsNum, { color: Colors.tertiary }]}>{data.streakDays}</Text>
              <Text style={styles.cardDetail}>day streak</Text>
            </View>
          </View>
        </View>

        {/* Today's Active Session Card */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Today{"'"}s Session</Text>
        </View>

        {data.todayWorkout ? (
          <View style={styles.workoutBanner}>
            <View style={styles.workoutBannerInfo}>
              <Text style={styles.workoutPlanName}>{data.todayWorkout.name}</Text>
              <View style={styles.workoutPlanMeta}>
                <View style={styles.metaBadge}>
                  <Ionicons name="time-outline" size={14} color={Colors.onSurfaceVariant} />
                  <Text style={styles.metaBadgeText}>{data.todayWorkout.duration}</Text>
                </View>
                <View style={styles.metaBadge}>
                  <Ionicons name="barbell-outline" size={14} color={Colors.onSurfaceVariant} />
                  <Text style={styles.metaBadgeText}>{data.todayWorkout.exercisesCount} exercises</Text>
                </View>
              </View>
            </View>

            <TouchableOpacity
              style={styles.startButton}
              onPress={() => router.push('/workout-session')}
            >
              <Text style={styles.startButtonText}>Start</Text>
              <Ionicons name="play-circle" size={18} color={Colors.onSecondary} />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.restDayCard}>
            <Ionicons name="cafe-outline" size={24} color={Colors.secondary} />
            <View style={styles.restDayTextGroup}>
              <Text style={styles.restDayTitle}>Active Rest Day</Text>
              <Text style={styles.restDayBody}>No workout scheduled. Perfect for recovery!</Text>
            </View>
          </View>
        )}

        {/* Next Workout Reference */}
        {data.nextWorkout && (
          <View style={styles.nextWorkoutBadge}>
            <Ionicons name="calendar-outline" size={14} color={Colors.onSurfaceVariant} style={{ marginRight: 6 }} />
            <Text style={styles.nextWorkoutText}>
              Next workout: <Text style={styles.nextWorkoutHighlight}>{data.nextWorkout.name}</Text> ({data.nextWorkout.day})
            </Text>
          </View>
        )}

        {/* Weekly Workout Statistics Card */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Weekly Statistics</Text>
          <Text style={styles.sectionAction}>Active stats</Text>
        </View>

        <View style={styles.weeklyStatsCard}>
          {/* Weekday frequency checkmarks */}
          <View style={styles.daysRow}>
            {data.weeklyDays.map((d, idx) => (
              <View key={idx} style={styles.dayColumn}>
                <View
                  style={[
                    styles.dayIndicator,
                    d.completed ? styles.dayIndicatorCompleted : styles.dayIndicatorEmpty,
                  ]}
                >
                  {d.completed && <Ionicons name="checkmark-sharp" size={16} color={Colors.onSecondary} />}
                </View>
                <Text style={styles.dayLabel}>{d.day}</Text>
              </View>
            ))}
          </View>

          {/* Aggregated totals */}
          <View style={styles.weeklyAggregates}>
            <View style={styles.aggItem}>
              <Ionicons name="barbell" size={18} color={Colors.primary} style={{ marginBottom: 4 }} />
              <Text style={styles.aggValue}>{data.weeklySummary.totalVolume.toLocaleString()}</Text>
              <Text style={styles.aggLabel}>Vol kg</Text>
            </View>
            <View style={styles.aggDivider} />
            <View style={styles.aggItem}>
              <Ionicons name="stopwatch" size={18} color={Colors.primary} style={{ marginBottom: 4 }} />
              <Text style={styles.aggValue}>{data.weeklySummary.totalMinutes}</Text>
              <Text style={styles.aggLabel}>Mins</Text>
            </View>
            <View style={styles.aggDivider} />
            <View style={styles.aggItem}>
              <Ionicons name="flame-outline" size={18} color={Colors.primary} style={{ marginBottom: 4 }} />
              <Text style={styles.aggValue}>{data.weeklySummary.avgDifficulty}</Text>
              <Text style={styles.aggLabel}>Avg RPE</Text>
            </View>
          </View>
        </View>

        {/* Quick Shortcuts Grid */}
        <View style={styles.shortcutsGrid}>
          <TouchableOpacity style={styles.shortcutBtn} onPress={() => router.push('/(tabs)/progress')}>
            <Ionicons name="analytics" size={22} color={Colors.primary} />
            <Text style={styles.shortcutBtnText}>Progress</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.shortcutBtn} onPress={() => router.push('/exercise-library')}>
            <Ionicons name="barbell" size={22} color={Colors.primary} />
            <Text style={styles.shortcutBtnText}>Library</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.shortcutBtn} onPress={() => router.push('/(tabs)/profile')}>
            <Ionicons name="person" size={22} color={Colors.primary} />
            <Text style={styles.shortcutBtnText}>Profile</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  scrollContainer: {
    paddingHorizontal: Spacing.containerMargin,
    paddingTop: Platform.OS === 'ios' ? 0 : Spacing.md,
    paddingBottom: 100,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
    marginTop: Spacing.sm,
  },
  greetingText: {
    ...Typography.headlineLgMobile,
    color: Colors.onSurface,
  },
  subGreeting: {
    ...Typography.bodyMd,
    fontSize: 14,
    color: Colors.onSurfaceVariant,
    opacity: 0.8,
  },
  notificationBtn: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.surfaceContainerHigh,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bentoGrid: {
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  bentoCard: {
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
  },
  cardLabel: {
    ...Typography.labelMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  statsNum: {
    ...Typography.displayLg,
    fontSize: 32,
    lineHeight: 38,
    color: Colors.onSurface,
  },
  statsUnit: {
    ...Typography.bodyMd,
    color: Colors.onSurfaceVariant,
    fontSize: 14,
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
  gridRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  cardDetail: {
    ...Typography.bodyMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
    marginTop: Spacing.xs,
  },
  streakLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: Spacing.sm,
    marginTop: Spacing.md,
  },
  sectionTitle: {
    ...Typography.headlineMd,
    fontSize: 18,
    color: Colors.onSurface,
  },
  sectionAction: {
    ...Typography.labelMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
  },
  workoutBanner: {
    backgroundColor: 'rgba(79, 70, 229, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(79, 70, 229, 0.25)',
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  workoutBannerInfo: {
    flex: 1,
  },
  workoutPlanName: {
    ...Typography.headlineMd,
    fontSize: 20,
    color: Colors.primary,
    marginBottom: Spacing.xs,
  },
  workoutPlanMeta: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  metaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaBadgeText: {
    ...Typography.bodyMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
  },
  startButton: {
    backgroundColor: Colors.secondary,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  startButtonText: {
    ...Typography.labelMd,
    fontSize: 12,
    color: Colors.onSecondary,
  },
  restDayCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  restDayTextGroup: {
    marginLeft: Spacing.md,
    flex: 1,
  },
  restDayTitle: {
    ...Typography.bodyLg,
    fontFamily: 'Inter-SemiBold',
    color: Colors.onSurface,
  },
  restDayBody: {
    ...Typography.bodyMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  nextWorkoutBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: Colors.surfaceContainerLow,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: BorderRadius.default,
    marginBottom: Spacing.md,
  },
  nextWorkoutText: {
    ...Typography.bodyMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
  },
  nextWorkoutHighlight: {
    color: Colors.primary,
    fontFamily: 'Inter-SemiBold',
  },
  weeklyStatsCard: {
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  daysRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
    paddingBottom: Spacing.md,
    marginBottom: Spacing.md,
  },
  dayColumn: {
    alignItems: 'center',
  },
  dayIndicator: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  dayIndicatorCompleted: {
    backgroundColor: Colors.secondaryContainer,
    borderWidth: 1,
    borderColor: Colors.secondary,
  },
  dayIndicatorEmpty: {
    backgroundColor: Colors.surfaceContainerHighest,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
  },
  dayLabel: {
    ...Typography.labelMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
  },
  weeklyAggregates: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
  },
  aggItem: {
    alignItems: 'center',
    flex: 1,
  },
  aggValue: {
    ...Typography.headlineMd,
    fontSize: 16,
    color: Colors.onSurface,
    lineHeight: 20,
  },
  aggLabel: {
    ...Typography.labelMd,
    fontSize: 10,
    color: Colors.onSurfaceVariant,
    textTransform: 'uppercase',
    marginTop: 2,
    letterSpacing: 0.5,
  },
  aggDivider: {
    width: 1,
    height: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  shortcutsGrid: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  shortcutBtn: {
    flex: 1,
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    borderRadius: BorderRadius.default,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  shortcutBtnText: {
    ...Typography.labelMd,
    fontSize: 12,
    color: Colors.onSurface,
  },

  // Skeleton Styles
  skeletonHeader: {
    paddingHorizontal: Spacing.containerMargin,
    paddingTop: Spacing.md,
    marginTop: Spacing.sm,
  },
  skeletonTextLineLarge: {
    width: 160,
    height: 24,
    backgroundColor: Colors.surfaceContainerHighest,
    borderRadius: 4,
    marginBottom: Spacing.xs,
  },
  skeletonTextLineSmall: {
    width: 200,
    height: 14,
    backgroundColor: Colors.surfaceContainerHigh,
    borderRadius: 4,
  },
  skeletonBento: {
    paddingHorizontal: Spacing.containerMargin,
    marginTop: Spacing.lg,
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  skeletonCard: {
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
  },
  skeletonRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },

  // Error States UI
  errorContainer: {
    alignItems: 'center',
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
  },
  errorIcon: {
    marginBottom: Spacing.md,
  },
  errorTitle: {
    ...Typography.headlineMd,
    color: Colors.error,
    fontSize: 20,
    marginBottom: Spacing.xs,
  },
  errorText: {
    ...Typography.bodyMd,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.lg,
  },
  retryBtn: {
    backgroundColor: Colors.secondary,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    borderRadius: BorderRadius.full,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  retryText: {
    ...Typography.labelMd,
    color: Colors.onSecondary,
  },
});
