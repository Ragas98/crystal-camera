import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../theme/colors';
import { Spacing, BorderRadius } from '../../theme/spacing';
import { Typography } from '../../theme/typography';

export default function WorkoutHistoryScreen() {
  const router = useRouter();

  // Mock summary metrics
  const monthlySummary = {
    month: 'October 2023',
    workoutsCompleted: 24,
    totalTime: '32.5h',
  };

  // Mock list of logged workouts
  const loggedWorkouts = [
    {
      id: 'h1',
      name: 'Full Body Blast',
      time: 'Today, 08:30 AM',
      duration: '52 min',
      icon: 'fitness',
      color: Colors.primary,
    },
    {
      id: 'h2',
      name: 'Morning Run',
      time: 'Yesterday, 06:15 AM',
      duration: '30 min',
      icon: 'walk',
      color: Colors.secondary,
    },
    {
      id: 'h3',
      name: 'Evening Yoga',
      time: 'Oct 22, 07:45 PM',
      duration: '45 min',
      icon: 'rose',
      color: Colors.tertiary,
    },
    {
      id: 'h4',
      name: 'Leg Day Special',
      time: 'Oct 21, 05:00 PM',
      duration: '65 min',
      icon: 'barbell',
      color: Colors.primary,
    },
  ];

  // Calendar Days representation
  const calendarDays = [
    { num: 26, isWorkout: false },
    { num: 27, isWorkout: true },
    { num: 28, isWorkout: true },
    { num: 29, isWorkout: false },
    { num: 30, isWorkout: true },
    { num: 1, isWorkout: false },
    { num: 2, isWorkout: true },
    { num: 3, isWorkout: false },
    { num: 4, isWorkout: true },
    { num: 5, isWorkout: true },
    { num: 6, isWorkout: false },
    { num: 7, isWorkout: true },
    { num: 8, isWorkout: false },
    { num: 9, isWorkout: false },
    { num: 10, isWorkout: true },
    { num: 11, isWorkout: true },
    { num: 12, isWorkout: false },
    { num: 13, isWorkout: true },
    { num: 14, isWorkout: false },
    { num: 15, isWorkout: true },
    { num: 16, isWorkout: true },
    { num: 17, isWorkout: false },
    { num: 18, isWorkout: true },
    { num: 19, isWorkout: false },
    { num: 20, isWorkout: false },
    { num: 21, isWorkout: true },
    { num: 22, isWorkout: true },
    { num: 23, isWorkout: false },
    { num: 24, isWorkout: true },
    { num: 25, isWorkout: false },
  ];

  const weekdayLabels = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back-sharp" size={24} color={Colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Workout History</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {/* October Summary Card */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryMonth}>{monthlySummary.month} Summary</Text>
          <View style={styles.summaryStatsRow}>
            <View style={styles.statCol}>
              <Text style={styles.statNum}>{monthlySummary.workoutsCompleted}</Text>
              <Text style={styles.statLabel}>Workouts</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statNum}>{monthlySummary.totalTime}</Text>
              <Text style={styles.statLabel}>Total Time</Text>
            </View>
          </View>
        </View>

        {/* Calendar Heatmap Block */}
        <View style={styles.calendarCard}>
          {/* Weekdays Headers */}
          <View style={styles.weekdayRow}>
            {weekdayLabels.map((day, idx) => (
              <Text key={idx} style={styles.weekdayLabel}>{day}</Text>
            ))}
          </View>
          
          {/* Days Grid */}
          <View style={styles.daysGrid}>
            {calendarDays.map((day, idx) => (
              <View
                key={idx}
                style={[
                  styles.dayCell,
                  day.isWorkout && styles.dayCellActive
                ]}
              >
                <Text
                  style={[
                    styles.dayText,
                    day.isWorkout && styles.dayTextActive
                  ]}
                >
                  {day.num}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Recent Workouts list */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Workouts</Text>
          <TouchableOpacity>
            <Text style={styles.viewAllText}>View All</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.historyList}>
          {loggedWorkouts.map(log => (
            <View key={log.id} style={styles.historyCard}>
              <View style={styles.cardInfo}>
                <View style={[styles.iconContainer, { backgroundColor: `${log.color}15` }]}>
                  <Ionicons name={log.icon as any} size={18} color={log.color} />
                </View>
                <View>
                  <Text style={styles.workoutName}>{log.name}</Text>
                  <Text style={styles.workoutTime}>{log.time}</Text>
                </View>
              </View>
              <View style={styles.workoutDuration}>
                <Text style={styles.durationText}>{log.duration}</Text>
                <Ionicons name="chevron-forward" size={14} color={Colors.onSurfaceVariant} />
              </View>
            </View>
          ))}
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.containerMargin,
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainerHigh,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    ...Typography.headlineMd,
    color: Colors.onSurface,
  },
  scrollContainer: {
    paddingHorizontal: Spacing.containerMargin,
    paddingBottom: 40,
  },
  summaryCard: {
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  summaryMonth: {
    ...Typography.labelMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  summaryStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: Colors.outlineVariant,
    opacity: 0.3,
  },
  statNum: {
    ...Typography.displayLg,
    fontSize: 28,
    lineHeight: 32,
    color: Colors.onSurface,
  },
  statLabel: {
    ...Typography.bodyMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  calendarCard: {
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  weekdayRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: Spacing.sm,
  },
  weekdayLabel: {
    ...Typography.labelMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    opacity: 0.5,
    width: 32,
    textAlign: 'center',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
    gap: 4,
  },
  dayCell: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  dayCellActive: {
    backgroundColor: Colors.primaryContainer,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  dayText: {
    ...Typography.bodyMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
  },
  dayTextActive: {
    color: Colors.onPrimaryContainer,
    fontFamily: 'Inter-SemiBold',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    ...Typography.headlineMd,
    fontSize: 18,
    color: Colors.onSurface,
  },
  viewAllText: {
    ...Typography.labelMd,
    fontSize: 12,
    color: Colors.primary,
  },
  historyList: {
    gap: Spacing.sm,
  },
  historyCard: {
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.default,
    justifyContent: 'center',
    alignItems: 'center',
  },
  workoutName: {
    ...Typography.bodyLg,
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
    color: Colors.onSurface,
  },
  workoutTime: {
    ...Typography.bodyMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
  },
  workoutDuration: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  durationText: {
    ...Typography.bodyMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
  },
});
