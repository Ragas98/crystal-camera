import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  RefreshControl,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '../../../theme/colors';
import { Spacing, BorderRadius } from '../../../theme/spacing';
import { Typography } from '../../../theme/typography';
import { useWorkoutStore, ExerciseSpec } from '../../../store/useWorkoutStore';
import { supabase } from '../../../services/supabase';

// ─── Types ─────────────────────────────────────────────────────────────────────

interface DbExercise {
  id: string;
  name: string;
  primary_muscle: string;
  secondary_muscles: string[];
  exercise_categories: { name: string } | null;
}

interface DbWorkoutDayExercise {
  id: string;
  display_order: number;
  target_sets: number;
  target_reps_min: number | null;
  target_reps_max: number | null;
  rest_seconds: number;
  notes: string | null;
  exercises: DbExercise | null;
}

interface WorkoutDay {
  id: string;
  day_of_week: string;
  day_name: string;
  description: string | null;
  is_rest_day: boolean;
  display_order: number;
  exercises: ExerciseSpec[];
  muscleGroups: string[];
}

interface ActivePlan {
  id: string;
  name: string;
  description: string | null;
  difficulty: string;
  duration_weeks: number;
  days_per_week: number;
  avg_session_minutes: number | null;
  category: string;
  activated_at: string | null;
}

// ─── Day Order Mapping ─────────────────────────────────────────────────────────

const DAY_ORDER: Record<string, number> = {
  monday: 0, tuesday: 1, wednesday: 2, thursday: 3,
  friday: 4, saturday: 5, sunday: 6,
};

const DAY_SHORT: Record<string, string> = {
  monday: 'Mon', tuesday: 'Tue', wednesday: 'Wed', thursday: 'Thu',
  friday: 'Fri', saturday: 'Sat', sunday: 'Sun',
};

const MUSCLE_COLORS: Record<string, string> = {
  chest: '#4F46E5', back: '#7C3AED', legs: '#c084fc', shoulders: '#f59e0b',
  biceps: '#10b981', triceps: '#06b6d4', abs: '#f97316', cardio: '#ef4444',
  glutes: '#8b5cf6', hamstrings: '#a78bfa', calves: '#34d399', forearms: '#60a5fa',
};

const getMuscleColor = (muscle: string) =>
  MUSCLE_COLORS[muscle.toLowerCase()] ?? Colors.primary;

// ─── Skeleton Component ─────────────────────────────────────────────────────────

function SkeletonBlock({ width, height, borderRadius = 8 }: { width: number | string; height: number; borderRadius?: number }) {
  const [anim] = useState(() => new Animated.Value(0.3));

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0.3, duration: 900, useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [anim]);

  return (
    <Animated.View
      style={{
        width: width as number,
        height,
        borderRadius,
        backgroundColor: Colors.surfaceContainerHighest,
        opacity: anim,
      }}
    />
  );
}

function WorkoutPlanSkeleton() {
  return (
    <View style={{ paddingHorizontal: Spacing.containerMargin, paddingTop: Spacing.md }}>
      <SkeletonBlock width="100%" height={80} borderRadius={BorderRadius.xl} />
      <View style={{ marginTop: Spacing.md, gap: Spacing.sm }}>
        {[1, 2, 3, 4].map(i => (
          <SkeletonBlock key={i} width="100%" height={88} borderRadius={BorderRadius.xl} />
        ))}
      </View>
    </View>
  );
}

// ─── Difficulty Badge Colors ────────────────────────────────────────────────────

const DIFFICULTY_COLOR: Record<string, string> = {
  beginner: '#10b981',
  intermediate: '#f59e0b',
  advanced: '#ef4444',
  elite: '#7C3AED',
};

// ─── Main Screen ────────────────────────────────────────────────────────────────

export default function WorkoutsScreen() {
  const router = useRouter();
  const { startWorkout, status: sessionStatus } = useWorkoutStore(s => ({
    startWorkout: s.startWorkout,
    status: s.status,
  }));

  const [activePlan, setActivePlan] = useState<ActivePlan | null>(null);
  const [workoutDays, setWorkoutDays] = useState<WorkoutDay[]>([]);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ── Fetch Plan Data ──────────────────────────────────────────────────────────

  const fetchPlanData = useCallback(async () => {
    try {
      setError(null);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }

      // 1. Fetch active plan
      const { data: planData, error: planError } = await supabase
        .from('workout_plans')
        .select('id, name, description, difficulty, duration_weeks, days_per_week, avg_session_minutes, category, activated_at')
        .eq('created_by', user.id)
        .eq('is_active', true)
        .is('deleted_at', null)
        .order('activated_at', { ascending: false })
        .limit(1)
        .single();

      if (planError || !planData) {
        setActivePlan(null);
        setWorkoutDays([]);
        setLoading(false);
        return;
      }

      setActivePlan(planData as ActivePlan);

      // 2. Fetch workout days with exercises
      const { data: daysData, error: daysError } = await supabase
        .from('workout_days')
        .select(`
          id,
          day_of_week,
          day_name,
          description,
          is_rest_day,
          display_order,
          workout_day_exercises (
            id,
            display_order,
            target_sets,
            target_reps_min,
            target_reps_max,
            rest_seconds,
            notes,
            exercises (
              id,
              name,
              primary_muscle,
              secondary_muscles,
              exercise_categories ( name )
            )
          )
        `)
        .eq('plan_id', planData.id)
        .eq('week_number', 1)
        .is('deleted_at', null)
        .order('display_order', { ascending: true });

      if (daysError) {
        console.error('[WorkoutsScreen] Error fetching days:', daysError);
        setError('Failed to load workout schedule.');
        setLoading(false);
        return;
      }

      // 3. Transform data
      const days: WorkoutDay[] = (daysData || []).map((day: any) => {
        const sortedExercises = (day.workout_day_exercises || []).sort(
          (a: DbWorkoutDayExercise, b: DbWorkoutDayExercise) => a.display_order - b.display_order
        );

        const muscleGroups: string[] = [];
        const specs: ExerciseSpec[] = sortedExercises
          .filter((wde: DbWorkoutDayExercise) => wde.exercises)
          .map((wde: DbWorkoutDayExercise) => {
            const ex = wde.exercises!;
            const muscle = ex.primary_muscle;
            if (muscle && !muscleGroups.includes(muscle)) muscleGroups.push(muscle);
            return {
              id: ex.id,
              name: ex.name,
              category: ex.exercise_categories?.name ?? 'General',
              primaryMuscle: ex.primary_muscle,
              secondaryMuscles: (ex.secondary_muscles || []).join(', '),
              targetSets: wde.target_sets,
              targetReps: wde.target_reps_min ?? wde.target_reps_max ?? 10,
              restSeconds: wde.rest_seconds,
              notes: wde.notes ?? undefined,
              workoutDayExerciseId: wde.id,
            };
          });

        return {
          id: day.id,
          day_of_week: day.day_of_week,
          day_name: day.day_name || day.day_of_week,
          description: day.description,
          is_rest_day: day.is_rest_day,
          display_order: day.display_order,
          exercises: specs,
          muscleGroups,
        };
      });

      // Sort by standard day order
      days.sort((a, b) => (DAY_ORDER[a.day_of_week] ?? 0) - (DAY_ORDER[b.day_of_week] ?? 0));

      setWorkoutDays(days);

      // Auto-select today
      const todayIdx = new Date().getDay(); // 0=Sun
      const todayMap: Record<number, string> = { 0: 'sunday', 1: 'monday', 2: 'tuesday', 3: 'wednesday', 4: 'thursday', 5: 'friday', 6: 'saturday' };
      const todayKey = todayMap[todayIdx];
      const matchIdx = days.findIndex(d => d.day_of_week === todayKey);
      setSelectedDayIndex(matchIdx >= 0 ? matchIdx : 0);
    } catch (e) {
      console.error('[WorkoutsScreen] Exception:', e);
      setError('An unexpected error occurred.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { setTimeout(() => fetchPlanData(), 0); }, [fetchPlanData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchPlanData();
  }, [fetchPlanData]);

  // ── Start Workout ────────────────────────────────────────────────────────────

  const selectedDay = workoutDays[selectedDayIndex];

  const handleStartWorkout = async () => {
    if (!selectedDay || selectedDay.exercises.length === 0) return;
    if (!activePlan) return;

    setStarting(true);
    const logId = await startWorkout(
      activePlan.id,
      selectedDay.id,
      selectedDay.day_name,
      selectedDay.exercises
    );
    setStarting(false);

    if (logId) {
      router.push('/workout-session');
    }
  };

  // ── Session In-Progress Redirect ──────────────────────────────────────────────

  const handleResumeSession = () => {
    router.push('/workout-session');
  };

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Workout Plan</Text>
          {activePlan ? (
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {activePlan.name} · {activePlan.duration_weeks}wk Program
            </Text>
          ) : (
            <Text style={styles.headerSubtitle}>No active plan</Text>
          )}
        </View>
        <TouchableOpacity style={styles.historyBtn} onPress={() => router.push('/workout-history')}>
          <Ionicons name="calendar-outline" size={22} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Active Session Banner */}
      {sessionStatus !== 'idle' && (
        <TouchableOpacity style={styles.sessionBanner} onPress={handleResumeSession} activeOpacity={0.85}>
          <LinearGradient
            colors={['#10b981', '#059669']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.sessionBannerGradient}
          >
            <View style={styles.sessionBannerLeft}>
              <View style={styles.sessionDot} />
              <Text style={styles.sessionBannerText}>Workout In Progress</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={styles.sessionBannerCTA}>Resume</Text>
              <Ionicons name="chevron-forward" size={16} color="#fff" />
            </View>
          </LinearGradient>
        </TouchableOpacity>
      )}

      {/* Day Selector Strip */}
      {workoutDays.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dayStripContent}
          style={styles.dayStrip}
        >
          {workoutDays.map((day, idx) => {
            const isSelected = idx === selectedDayIndex;
            const short = DAY_SHORT[day.day_of_week] ?? day.day_of_week.slice(0, 3);
            return (
              <TouchableOpacity
                key={day.id}
                style={[styles.dayPill, isSelected && styles.dayPillActive, day.is_rest_day && styles.dayPillRest]}
                onPress={() => setSelectedDayIndex(idx)}
                activeOpacity={0.75}
              >
                <Text style={[styles.dayPillText, isSelected && styles.dayPillTextActive]}>{short}</Text>
                {!day.is_rest_day && (
                  <View style={[styles.dayDot, isSelected && styles.dayDotActive]} />
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {/* Main Scroll Area */}
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primary}
          />
        }
      >
        {/* Loading State */}
        {loading && <WorkoutPlanSkeleton />}

        {/* Error State */}
        {!loading && error && (
          <View style={styles.emptyState}>
            <Ionicons name="alert-circle-outline" size={48} color={Colors.error} />
            <Text style={styles.emptyTitle}>Something went wrong</Text>
            <Text style={styles.emptyDesc}>{error}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={fetchPlanData}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* No Plan State */}
        {!loading && !error && !activePlan && (
          <View style={styles.emptyState}>
            <Ionicons name="barbell-outline" size={56} color={Colors.primary} style={{ opacity: 0.4 }} />
            <Text style={styles.emptyTitle}>No Active Plan</Text>
            <Text style={styles.emptyDesc}>
              Start a workout plan to see your weekly schedule here. Explore the exercise library to build your first program.
            </Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => router.push('/exercise-library')}>
              <Text style={styles.retryBtnText}>Browse Exercises</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Plan Summary Cards */}
        {!loading && !error && activePlan && (
          <View style={styles.planSummaryRow}>
            <View style={styles.planStatCard}>
              <Ionicons name="calendar" size={20} color={Colors.primary} />
              <Text style={styles.planStatValue}>{activePlan.days_per_week}x</Text>
              <Text style={styles.planStatLabel}>Per Week</Text>
            </View>
            <View style={styles.planStatCard}>
              <Ionicons name="time-outline" size={20} color={Colors.tertiary} />
              <Text style={[styles.planStatValue, { color: Colors.tertiary }]}>
                {activePlan.avg_session_minutes ?? '—'}
              </Text>
              <Text style={styles.planStatLabel}>Avg. Mins</Text>
            </View>
            <View style={styles.planStatCard}>
              <Ionicons name="trophy-outline" size={20} color={Colors.secondary} />
              <Text style={[styles.planStatValue, { color: Colors.secondary, fontSize: 12 }]}>
                {activePlan.difficulty.charAt(0).toUpperCase() + activePlan.difficulty.slice(1)}
              </Text>
              <Text style={styles.planStatLabel}>Difficulty</Text>
            </View>
          </View>
        )}

        {/* Selected Day Content */}
        {!loading && !error && selectedDay && (
          <>
            {/* Day Banner */}
            <View style={styles.dayBanner}>
              <View style={styles.dayBannerLeft}>
                <Text style={styles.dayBannerName}>{selectedDay.day_name}</Text>
                {selectedDay.description ? (
                  <Text style={styles.dayBannerDesc}>{selectedDay.description}</Text>
                ) : null}
              </View>
              {!selectedDay.is_rest_day && (
                <View style={[styles.difficultyBadge, { backgroundColor: DIFFICULTY_COLOR[activePlan?.difficulty ?? 'intermediate'] + '22' }]}>
                  <Text style={[styles.difficultyText, { color: DIFFICULTY_COLOR[activePlan?.difficulty ?? 'intermediate'] }]}>
                    {activePlan?.difficulty ? activePlan.difficulty.charAt(0).toUpperCase() + activePlan.difficulty.slice(1) : '—'}
                  </Text>
                </View>
              )}
            </View>

            {/* Muscle Group Chips */}
            {!selectedDay.is_rest_day && selectedDay.muscleGroups.length > 0 && (
              <View style={styles.muscleChipsRow}>
                {selectedDay.muscleGroups.map(m => (
                  <View key={m} style={[styles.muscleChip, { borderColor: getMuscleColor(m) + '60', backgroundColor: getMuscleColor(m) + '15' }]}>
                    <View style={[styles.muscleDot, { backgroundColor: getMuscleColor(m) }]} />
                    <Text style={[styles.muscleChipText, { color: getMuscleColor(m) }]}>
                      {m.charAt(0).toUpperCase() + m.slice(1)}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {/* Rest Day Banner */}
            {selectedDay.is_rest_day ? (
              <View style={styles.recoveryContainer}>
                <Text style={styles.recoveryIcon}>🛌</Text>
                <Text style={styles.recoveryTitle}>Active Recovery Day</Text>
                <Text style={styles.recoveryDesc}>
                  No structured training today. Focus on mobility, stretching, and quality nutrition to support muscle repair and growth.
                </Text>
                <View style={styles.recoveryTips}>
                  {['10 min foam roll', 'Light walking', 'Hydration 3L+'].map(tip => (
                    <View key={tip} style={styles.recoveryTipRow}>
                      <Ionicons name="leaf-outline" size={14} color={Colors.secondary} />
                      <Text style={styles.recoveryTipText}>{tip}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : (
              <>
                {/* Exercise List Header */}
                <View style={styles.listHeader}>
                  <Text style={styles.listTitle}>Exercise List</Text>
                  <View style={styles.listBadge}>
                    <Text style={styles.listBadgeText}>{selectedDay.exercises.length} Exercises</Text>
                  </View>
                </View>

                {/* Exercise Cards */}
                <View style={styles.exerciseList}>
                  {selectedDay.exercises.map((ex, idx) => (
                    <View key={ex.id} style={styles.exerciseCard}>
                      {/* Exercise Header Row */}
                      <View style={styles.cardInfoRow}>
                        <View style={[styles.exerciseIndexBadge, { backgroundColor: getMuscleColor(ex.primaryMuscle ?? 'chest') + '20' }]}>
                          <Text style={[styles.exerciseIndex, { color: getMuscleColor(ex.primaryMuscle ?? 'chest') }]}>{idx + 1}</Text>
                        </View>
                        <View style={styles.exerciseMeta}>
                          <Text style={styles.exerciseName}>{ex.name}</Text>
                          <View style={styles.metaRow}>
                            <View style={[styles.categoryBadge, { backgroundColor: getMuscleColor(ex.primaryMuscle ?? 'chest') + '18' }]}>
                              <Text style={[styles.categoryBadgeText, { color: getMuscleColor(ex.primaryMuscle ?? 'chest') }]}>
                                {ex.category}
                              </Text>
                            </View>
                            <Text style={styles.setsText}>
                              {ex.targetSets} sets × {ex.targetReps} reps
                            </Text>
                          </View>
                        </View>
                      </View>

                      {/* Muscle Targets */}
                      <View style={styles.muscleTargetRow}>
                        <Ionicons name="body-outline" size={12} color={Colors.onSurfaceVariant} />
                        <Text style={styles.muscleTargetText} numberOfLines={1}>
                          {ex.primaryMuscle ? ex.primaryMuscle.charAt(0).toUpperCase() + ex.primaryMuscle.slice(1) : ex.category}
                          {ex.secondaryMuscles ? ` · ${ex.secondaryMuscles}` : ''}
                        </Text>
                      </View>

                      {/* Prescription Row */}
                      <View style={styles.prescriptionRow}>
                        <View style={styles.prescriptionItem}>
                          <Ionicons name="timer-outline" size={13} color={Colors.onSurfaceVariant} />
                          <Text style={styles.prescriptionText}>Rest {ex.restSeconds}s</Text>
                        </View>
                        {ex.notes ? (
                          <View style={styles.prescriptionItem}>
                            <Ionicons name="information-circle-outline" size={13} color={Colors.primary} />
                            <Text style={[styles.prescriptionText, { color: Colors.primary }]} numberOfLines={1}>{ex.notes}</Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </View>

                {/* Launch Button */}
                <TouchableOpacity
                  style={[styles.launchBtn, (starting || sessionStatus !== 'idle') && { opacity: 0.6 }]}
                  activeOpacity={0.85}
                  onPress={sessionStatus !== 'idle' ? handleResumeSession : handleStartWorkout}
                  disabled={starting}
                >
                  <LinearGradient
                    colors={sessionStatus !== 'idle' ? ['#10b981', '#059669'] : Colors.primaryGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.launchBtnGradient}
                  >
                    {starting ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <>
                        <Text style={styles.launchBtnText}>
                          {sessionStatus !== 'idle' ? 'Resume Workout' : 'Start Training'}
                        </Text>
                        <Ionicons name={sessionStatus !== 'idle' ? 'play-circle' : 'arrow-forward'} size={20} color="#fff" />
                      </>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.containerMargin,
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  headerTitle: {
    ...Typography.headlineLgMobile,
    color: Colors.onSurface,
  },
  headerSubtitle: {
    ...Typography.labelMd,
    color: Colors.onSurfaceVariant,
    fontSize: 12,
    marginTop: 2,
    maxWidth: 240,
  },
  historyBtn: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.surfaceContainerHigh,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Session banner
  sessionBanner: {
    marginHorizontal: Spacing.containerMargin,
    marginBottom: Spacing.md,
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
  },
  sessionBannerGradient: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.xl,
  },
  sessionBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  sessionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ffffff',
  },
  sessionBannerText: {
    ...Typography.labelMd,
    fontSize: 13,
    color: '#ffffff',
  },
  sessionBannerCTA: {
    ...Typography.labelMd,
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
  },

  // Day selector strip
  dayStrip: {
    marginBottom: Spacing.md,
  },
  dayStripContent: {
    paddingHorizontal: Spacing.containerMargin,
    gap: Spacing.sm,
    paddingRight: Spacing.containerMargin + Spacing.sm,
  },
  dayPill: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainerLow,
    alignItems: 'center',
    minWidth: 52,
    gap: 4,
  },
  dayPillActive: {
    backgroundColor: Colors.primaryContainer,
  },
  dayPillRest: {
    opacity: 0.6,
  },
  dayPillText: {
    ...Typography.labelMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
  },
  dayPillTextActive: {
    color: Colors.onPrimaryContainer,
  },
  dayDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.outlineVariant,
  },
  dayDotActive: {
    backgroundColor: Colors.onPrimaryContainer,
  },

  // Scroll area
  scrollContainer: {
    paddingHorizontal: Spacing.containerMargin,
    paddingBottom: 120,
    gap: Spacing.md,
  },

  // Plan summary cards
  planSummaryRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  planStatCard: {
    flex: 1,
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    alignItems: 'center',
    gap: 4,
  },
  planStatValue: {
    ...Typography.statsNum,
    color: Colors.primary,
    fontSize: 20,
  },
  planStatLabel: {
    ...Typography.labelMd,
    fontSize: 10,
    color: Colors.onSurfaceVariant,
    textTransform: 'uppercase',
  },

  // Day Banner
  dayBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
  },
  dayBannerLeft: {
    flex: 1,
  },
  dayBannerName: {
    ...Typography.headlineMd,
    fontSize: 20,
    color: Colors.onSurface,
  },
  dayBannerDesc: {
    ...Typography.bodyMd,
    fontSize: 13,
    color: Colors.onSurfaceVariant,
    marginTop: 4,
  },
  difficultyBadge: {
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    marginLeft: Spacing.sm,
  },
  difficultyText: {
    ...Typography.labelMd,
    fontSize: 11,
  },

  // Muscle chips
  muscleChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  muscleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  muscleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  muscleChipText: {
    ...Typography.labelMd,
    fontSize: 11,
  },

  // Exercise list
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  listTitle: {
    ...Typography.headlineMd,
    fontSize: 18,
    color: Colors.onSurface,
  },
  listBadge: {
    backgroundColor: Colors.surfaceContainerHighest,
    paddingVertical: 4,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.full,
  },
  listBadgeText: {
    ...Typography.labelMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
  },
  exerciseList: {
    gap: Spacing.sm,
  },
  exerciseCard: {
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  cardInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  exerciseIndexBadge: {
    width: 34,
    height: 34,
    borderRadius: BorderRadius.default,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  exerciseIndex: {
    ...Typography.labelMd,
    fontSize: 14,
  },
  exerciseMeta: {
    flex: 1,
  },
  exerciseName: {
    ...Typography.bodyLg,
    color: Colors.onSurface,
    fontFamily: 'Inter-SemiBold',
    fontSize: 15,
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: 3,
    flexWrap: 'wrap',
  },
  categoryBadge: {
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 4,
  },
  categoryBadgeText: {
    ...Typography.labelMd,
    fontSize: 10,
  },
  setsText: {
    ...Typography.bodyMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
  },
  muscleTargetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: 'rgba(70, 69, 85, 0.18)',
  },
  muscleTargetText: {
    ...Typography.bodyMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    flex: 1,
  },
  prescriptionRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    flexWrap: 'wrap',
  },
  prescriptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  prescriptionText: {
    ...Typography.bodyMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
  },

  // Launch button
  launchBtn: {
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
  },
  launchBtnGradient: {
    height: 56,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.sm,
    borderRadius: BorderRadius.xl,
  },
  launchBtnText: {
    ...Typography.headlineMd,
    fontSize: 16,
    color: '#ffffff',
  },

  // Empty state
  emptyState: {
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  emptyTitle: {
    ...Typography.headlineMd,
    fontSize: 20,
    color: Colors.onSurface,
    textAlign: 'center',
  },
  emptyDesc: {
    ...Typography.bodyMd,
    fontSize: 14,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 22,
  },
  retryBtn: {
    marginTop: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primaryContainer,
  },
  retryBtnText: {
    ...Typography.labelMd,
    color: Colors.onPrimaryContainer,
  },

  // Recovery day
  recoveryContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
    paddingHorizontal: Spacing.lg,
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    gap: Spacing.sm,
  },
  recoveryIcon: {
    fontSize: 48,
  },
  recoveryTitle: {
    ...Typography.headlineMd,
    fontSize: 20,
    color: Colors.onSurface,
  },
  recoveryDesc: {
    ...Typography.bodyMd,
    fontSize: 14,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 22,
  },
  recoveryTips: {
    alignSelf: 'stretch',
    marginTop: Spacing.sm,
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  recoveryTipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  recoveryTipText: {
    ...Typography.bodyMd,
    fontSize: 13,
    color: Colors.onSurfaceVariant,
  },
});
