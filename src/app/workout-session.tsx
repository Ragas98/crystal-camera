import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  Dimensions,
  Alert,
  TextInput,
  Modal,
  Platform,
  ScrollView,
  KeyboardAvoidingView,
  Animated,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import { Colors } from '../../theme/colors';
import { Spacing, BorderRadius } from '../../theme/spacing';
import { Typography } from '../../theme/typography';
import { useWorkoutStore } from '../../store/useWorkoutStore';

const { width } = Dimensions.get('window');

// ─── Muscle color helper ─────────────────────────────────────────────────────────

const MUSCLE_COLORS: Record<string, string> = {
  chest: '#4F46E5', back: '#7C3AED', legs: '#c084fc', shoulders: '#f59e0b',
  biceps: '#10b981', triceps: '#06b6d4', abs: '#f97316', cardio: '#ef4444',
  glutes: '#8b5cf6', hamstrings: '#a78bfa', calves: '#34d399', forearms: '#60a5fa',
};
const getMuscleColor = (muscle?: string) =>
  MUSCLE_COLORS[(muscle ?? 'chest').toLowerCase()] ?? Colors.primary;

// ─── Set State Chip ──────────────────────────────────────────────────────────────

function SetChip({ setNum, completed, active }: { setNum: number; completed: boolean; active: boolean }) {
  return (
    <View style={[
      chipStyles.chip,
      completed && chipStyles.completed,
      active && chipStyles.active,
    ]}>
      {completed ? (
        <Ionicons name="checkmark" size={11} color="#fff" />
      ) : (
        <Text style={[chipStyles.text, active && chipStyles.activeText]}>{setNum}</Text>
      )}
    </View>
  );
}

const chipStyles = StyleSheet.create({
  chip: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: Colors.surfaceContainerHighest,
    borderWidth: 1, borderColor: Colors.glassBorder,
    justifyContent: 'center', alignItems: 'center',
  },
  completed: {
    backgroundColor: Colors.secondaryContainer,
    borderColor: Colors.secondary,
  },
  active: {
    borderColor: Colors.primary,
    backgroundColor: Colors.surfaceContainerHigh,
  },
  text: {
    ...Typography.labelMd, fontSize: 11, color: Colors.onSurfaceVariant,
  },
  activeText: { color: Colors.primary },
});

// ─── Elapsed Timer ────────────────────────────────────────────────────────────────

function useElapsedTime(startedAt: Date | null, pausedDurationSecs: number, status: string) {
  const [elapsed, setElapsed] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);

    if (status === 'active' && startedAt) {
      intervalRef.current = setInterval(() => {
        const rawMs = Date.now() - startedAt.getTime();
        const netSecs = Math.max(0, Math.floor(rawMs / 1000) - pausedDurationSecs);
        setElapsed(netSecs);
      }, 1000);
    } else if (status === 'paused' && startedAt) {
      const rawMs = Date.now() - startedAt.getTime();
      setTimeout(() => setElapsed(Math.max(0, Math.floor(rawMs / 1000) - pausedDurationSecs)), 0);
    }

    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [status, startedAt, pausedDurationSecs]);

  const mins = Math.floor(elapsed / 60).toString().padStart(2, '0');
  const secs = (elapsed % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

// ─── Increment/Decrement Input ────────────────────────────────────────────────────

function StepInput({
  label, value, onChangeValue, step = 1, minValue = 0, unit = '',
}: {
  label: string;
  value: number;
  onChangeValue: (v: number) => void;
  step?: number;
  minValue?: number;
  unit?: string;
}) {
  const [rawText, setRawText] = useState(value.toString());

  useEffect(() => {
    setTimeout(() => setRawText(value.toString()), 0);
  }, [value]);

  const handleChange = (text: string) => {
    setRawText(text);
    const parsed = parseFloat(text);
    if (!isNaN(parsed) && parsed >= minValue) {
      onChangeValue(parsed);
    }
  };

  const inc = () => {
    const next = parseFloat((value + step).toFixed(2));
    onChangeValue(next);
  };
  const dec = () => {
    const next = parseFloat(Math.max(minValue, value - step).toFixed(2));
    onChangeValue(next);
  };

  return (
    <View style={stepStyles.container}>
      <Text style={stepStyles.label}>{label}</Text>
      <View style={stepStyles.row}>
        <TouchableOpacity style={stepStyles.btn} onPress={dec}>
          <Ionicons name="remove" size={18} color={Colors.onSurface} />
        </TouchableOpacity>
        <View style={stepStyles.inputWrapper}>
          <TextInput
            style={stepStyles.input}
            value={rawText}
            onChangeText={handleChange}
            keyboardType="decimal-pad"
            selectTextOnFocus
          />
          {unit ? <Text style={stepStyles.unit}>{unit}</Text> : null}
        </View>
        <TouchableOpacity style={stepStyles.btn} onPress={inc}>
          <Ionicons name="add" size={18} color={Colors.onSurface} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const stepStyles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', gap: 6 },
  label: { ...Typography.labelMd, fontSize: 10, color: Colors.onSurfaceVariant, textTransform: 'uppercase', letterSpacing: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  btn: {
    width: 36, height: 36, borderRadius: BorderRadius.default,
    backgroundColor: Colors.surfaceContainerHighest,
    borderWidth: 1, borderColor: Colors.glassBorder,
    justifyContent: 'center', alignItems: 'center',
  },
  inputWrapper: { flexDirection: 'row', alignItems: 'baseline', gap: 2, minWidth: 60, justifyContent: 'center' },
  input: {
    ...Typography.displayLg, fontSize: 22, lineHeight: 26,
    color: Colors.onSurface, minWidth: 48,
    textAlign: 'center', padding: 0,
  },
  unit: { ...Typography.labelMd, fontSize: 12, color: Colors.onSurfaceVariant },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────────

export default function WorkoutSessionScreen() {
  const router = useRouter();

  const {
    status,
    exercises,
    currentExerciseIndex,
    loggedSets,
    exerciseNotes,
    restTimeRemaining,
    restTimeTotal,
    timerActive,
    startedAt,
    pausedDurationSecs,
    markSetComplete,
    setExerciseNote,
    nextExercise,
    previousExercise,
    pauseWorkout,
    resumeWorkout,
    stopRestTimer,
    cancelWorkout,
    finishWorkout,
    tryResumeSession,
  } = useWorkoutStore();

  // ── Local State ────────────────────────────────────────────────────────────────

  const [weightInput, setWeightInput] = useState(0);
  const [repsInput, setRepsInput] = useState(10);
  const [notesModalVisible, setNotesModalVisible] = useState(false);
  const [notesDraft, setNotesDraft] = useState('');
  const [setFeedbackMsg, setSetFeedbackMsg] = useState('');
  const [completing, setCompleting] = useState(false);
  const feedbackAnim = useState(() => new Animated.Value(0))[0];

  const elapsedDisplay = useElapsedTime(startedAt, pausedDurationSecs, status);

  // ── Current Exercise Data ─────────────────────────────────────────────────────

  const currentEx = exercises[currentExerciseIndex] ?? null;
  const currentSets = currentEx ? (loggedSets[currentEx.id] ?? []) : [];
  const nextIncompleteIdx = currentSets.findIndex(s => !s.completed);
  const setsCompleted = currentSets.filter(s => s.completed).length;
  const allSetsComplete = currentEx ? setsCompleted >= currentEx.targetSets : false;
  const activeSetIndex = nextIncompleteIdx !== -1 ? nextIncompleteIdx : currentSets.length - 1;

  // ── Sync inputs when exercise or completed-sets count changes ─────────────────

  useEffect(() => {
    if (!currentEx) return;
    const targetSet = currentSets[activeSetIndex];
    setTimeout(() => {
      setRepsInput(targetSet?.reps ?? currentEx.targetReps);
      setWeightInput(targetSet?.weight ?? 0);
    }, 0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentExerciseIndex, setsCompleted]);

  // ── Try auto-resume on mount ──────────────────────────────────────────────────

  useFocusEffect(
    useCallback(() => {
      if (status === 'idle') {
        tryResumeSession().then(resumed => {
          if (!resumed) {
            // No session to resume — go back to workouts
            router.replace('/(tabs)/workouts');
          }
        });
      }
    }, [status, tryResumeSession, router])
  );

  // ── Feedback animation ─────────────────────────────────────────────────────────

  const showFeedback = (msg: string) => {
    setSetFeedbackMsg(msg);
    feedbackAnim.setValue(0);
    Animated.sequence([
      Animated.timing(feedbackAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.delay(1200),
      Animated.timing(feedbackAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]).start(() => setSetFeedbackMsg(''));
  };

  // ── Actions ───────────────────────────────────────────────────────────────────

  const handleMarkSetComplete = () => {
    if (!currentEx) return;
    if (nextIncompleteIdx === -1) {
      Alert.alert('All Sets Complete!', 'Move to the next exercise or finish the workout.');
      return;
    }
    markSetComplete(currentEx.id, nextIncompleteIdx, repsInput, weightInput, true);
    showFeedback('Set Logged! 🔥');
  };

  const handleFinishWorkout = () => {
    Alert.alert(
      'Complete Workout',
      'Are you sure you want to finish this session? All logged sets will be saved.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Finish & Save',
          onPress: async () => {
            setCompleting(true);
            const success = await finishWorkout();
            setCompleting(false);
            if (success) {
              Alert.alert(
                '💪 Workout Complete!',
                `Great session! You trained for ${elapsedDisplay}. Check your history for full stats.`,
                [{ text: 'Done', onPress: () => router.replace('/(tabs)') }]
              );
            } else {
              Alert.alert('Error', 'Could not save session. Please try again.');
            }
          },
        },
      ]
    );
  };

  const handleCancelWorkout = () => {
    Alert.alert(
      'Abandon Workout',
      'Your logged sets will be lost. Are you sure?',
      [
        { text: 'Keep Going', style: 'default' },
        {
          text: 'Abandon',
          style: 'destructive',
          onPress: async () => {
            await cancelWorkout();
            router.replace('/(tabs)/workouts');
          },
        },
      ]
    );
  };

  const handleSaveNotes = () => {
    if (!currentEx) return;
    setExerciseNote(currentEx.id, notesDraft);
    setNotesModalVisible(false);
  };

  const openNotesModal = () => {
    if (!currentEx) return;
    setNotesDraft(exerciseNotes[currentEx.id] ?? '');
    setNotesModalVisible(true);
  };

  // ── Rest Timer Circle ─────────────────────────────────────────────────────────

  const strokeWidth = 5;
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  const timerProgress = timerActive && restTimeTotal > 0
    ? restTimeRemaining / restTimeTotal
    : 0;
  const strokeDashoffset = circumference - timerProgress * circumference;

  const formatRestTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return m > 0 ? `${m}:${s.toString().padStart(2, '0')}` : `${s}s`;
  };

  // ── Next exercise name ─────────────────────────────────────────────────────────

  const nextExName = currentExerciseIndex < exercises.length - 1
    ? exercises[currentExerciseIndex + 1].name
    : null;

  const isLastExercise = currentExerciseIndex === exercises.length - 1;
  const muscleColor = getMuscleColor(currentEx?.primaryMuscle);

  // ── Loading / idle guard ──────────────────────────────────────────────────────

  if (status === 'idle') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingCenter}>
          <Ionicons name="barbell-outline" size={48} color={Colors.primary} style={{ opacity: 0.4 }} />
          <Text style={styles.loadingText}>Loading session…</Text>
        </View>
      </SafeAreaView>
    );
  }

  // ── Paused Overlay ─────────────────────────────────────────────────────────────

  const isPaused = status === 'paused';

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>

        {/* Paused Overlay */}
        {isPaused && (
          <View style={styles.pausedOverlay}>
            <View style={styles.pausedCard}>
              <Text style={styles.pausedIcon}>⏸</Text>
              <Text style={styles.pausedTitle}>Workout Paused</Text>
              <Text style={styles.pausedSubtitle}>Your session is saved. Resume when you&apos;re ready.</Text>
              <TouchableOpacity style={styles.resumeButton} onPress={resumeWorkout} activeOpacity={0.85}>
                <LinearGradient
                  colors={Colors.primaryGradient}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={styles.resumeButtonGradient}
                >
                  <Ionicons name="play" size={22} color="#fff" />
                  <Text style={styles.resumeButtonText}>Resume Workout</Text>
                </LinearGradient>
              </TouchableOpacity>
              <TouchableOpacity style={styles.abandonBtn} onPress={handleCancelWorkout}>
                <Text style={styles.abandonBtnText}>Abandon Session</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ── Top Navigation Bar ───────────────────────────────────────────────── */}
        <View style={styles.focusHeader}>
          <View style={styles.headerLeft}>
            <TouchableOpacity style={styles.closeBtn} onPress={handleCancelWorkout}>
              <Ionicons name="close-sharp" size={22} color={Colors.onSurface} />
            </TouchableOpacity>
            <View>
              <Text style={styles.focusMeta} numberOfLines={1}>
                Exercise {currentExerciseIndex + 1} of {exercises.length}
              </Text>
              <Text style={styles.activeExerciseTitle} numberOfLines={1}>
                {currentEx?.name ?? '—'}
              </Text>
            </View>
          </View>

          {/* Timer + Pause */}
          <View style={styles.headerRight}>
            <View style={styles.elapsedBadge}>
              <Ionicons name="time-outline" size={13} color={Colors.onSurfaceVariant} />
              <Text style={styles.elapsedText}>{elapsedDisplay}</Text>
            </View>
            <TouchableOpacity
              style={[styles.pauseBtn, isPaused && styles.pauseBtnActive]}
              onPress={isPaused ? resumeWorkout : pauseWorkout}
            >
              <Ionicons
                name={isPaused ? 'play-sharp' : 'pause-sharp'}
                size={16}
                color={isPaused ? Colors.secondary : Colors.onSurface}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Main Scrollable Content ──────────────────────────────────────────── */}
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.mainContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Exercise Visual Panel */}
          <View style={styles.exerciseVisualPanel}>
            <View style={[styles.exerciseVisualInner, { borderColor: muscleColor + '40' }]}>
              {/* Background Icon */}
              <Ionicons name="barbell-outline" size={64} color={muscleColor} style={{ opacity: 0.12 }} />
              {/* Category Label */}
              <View style={[styles.categoryBadge, { backgroundColor: muscleColor + '20', borderColor: muscleColor + '40' }]}>
                <Text style={[styles.categoryBadgeText, { color: muscleColor }]}>
                  {currentEx?.category ?? '—'}
                </Text>
              </View>
              {/* Muscle Info */}
              <View style={styles.muscleInfoPanel}>
                <View style={styles.muscleRow}>
                  <Ionicons name="body-outline" size={13} color={Colors.onSurfaceVariant} />
                  <Text style={styles.primaryMuscleText}>
                    {currentEx?.primaryMuscle
                      ? currentEx.primaryMuscle.charAt(0).toUpperCase() + currentEx.primaryMuscle.slice(1)
                      : 'General'}
                  </Text>
                </View>
                {currentEx?.secondaryMuscles ? (
                  <Text style={styles.secondaryMuscleText} numberOfLines={1}>
                    Also: {currentEx.secondaryMuscles}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>

          {/* ── Coaching Note (from plan) ───────────────────────────────────────── */}
          {currentEx?.notes ? (
            <View style={styles.coachingNote}>
              <Ionicons name="information-circle" size={15} color={Colors.primary} />
              <Text style={styles.coachingNoteText} numberOfLines={2}>{currentEx.notes}</Text>
            </View>
          ) : null}

          {/* ── Set Chips Progress Row ──────────────────────────────────────────── */}
          <View style={styles.setProgressRow}>
            <Text style={styles.setProgressLabel}>Sets</Text>
            <View style={styles.setChipsRow}>
              {currentSets.map((s, i) => (
                <SetChip
                  key={i}
                  setNum={i + 1}
                  completed={s.completed}
                  active={i === nextIncompleteIdx}
                />
              ))}
            </View>
            <Text style={styles.setProgressCount}>
              {setsCompleted}/{currentEx?.targetSets ?? 0}
            </Text>
          </View>

          {/* ── Stats Bento Grid ────────────────────────────────────────────────── */}
          <View style={styles.statsGrid}>
            {/* Reps Input */}
            <View style={styles.statsCard}>
              <StepInput
                label="Reps"
                value={repsInput}
                onChangeValue={setRepsInput}
                step={1}
                minValue={1}
              />
            </View>

            {/* Weight Input */}
            <View style={styles.statsCard}>
              <StepInput
                label="Weight"
                value={weightInput}
                onChangeValue={setWeightInput}
                step={2.5}
                minValue={0}
                unit="kg"
              />
            </View>

            {/* Rest Timer */}
            <View style={[styles.statsCard, styles.timerCard]}>
              <View style={styles.timerTextCol}>
                <Text style={styles.timerLabel}>Rest Timer</Text>
                {timerActive ? (
                  <Text style={styles.timerDisplay}>{formatRestTime(restTimeRemaining)}</Text>
                ) : (
                  <Text style={[styles.timerDisplay, { color: Colors.onSurfaceVariant }]}>Ready</Text>
                )}
              </View>
              <TouchableOpacity onPress={timerActive ? stopRestTimer : undefined}>
                <Svg width="68" height="68" viewBox="0 0 68 68">
                  <Circle
                    cx="34" cy="34" r={radius}
                    stroke={Colors.surfaceContainerHighest}
                    strokeWidth={strokeWidth}
                    fill="transparent"
                  />
                  <Circle
                    cx="34" cy="34" r={radius}
                    stroke={timerActive ? Colors.secondary : Colors.outlineVariant}
                    strokeWidth={strokeWidth}
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    fill="transparent"
                    transform="rotate(-90 34 34)"
                  />
                </Svg>
                <View style={styles.timerCenterIcon}>
                  <Ionicons
                    name={timerActive ? 'stop-circle-outline' : 'timer-outline'}
                    size={18}
                    color={timerActive ? Colors.secondary : Colors.outlineVariant}
                  />
                </View>
              </TouchableOpacity>
            </View>
          </View>

          {/* ── All Sets Summary (completed) ─────────────────────────────────────── */}
          {setsCompleted > 0 && (
            <View style={styles.setLogCard}>
              <Text style={styles.setLogTitle}>Logged Sets</Text>
              <View style={styles.setLogTable}>
                <View style={styles.setLogHeaderRow}>
                  <Text style={styles.setLogHeaderCell}>Set</Text>
                  <Text style={styles.setLogHeaderCell}>Weight</Text>
                  <Text style={styles.setLogHeaderCell}>Reps</Text>
                  <Text style={styles.setLogHeaderCell}>Form</Text>
                </View>
                {currentSets.filter(s => s.completed).map((s, i) => (
                  <View key={i} style={styles.setLogRow}>
                    <Text style={styles.setLogCell}>{i + 1}</Text>
                    <Text style={styles.setLogCell}>{s.weight}kg</Text>
                    <Text style={styles.setLogCell}>{s.reps}</Text>
                    <Ionicons
                      name={s.isClean ? 'checkmark-circle' : 'alert-circle'}
                      size={14}
                      color={s.isClean ? Colors.secondary : Colors.tertiary}
                    />
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* ── User Notes for this Exercise ────────────────────────────────────── */}
          <TouchableOpacity style={styles.notesRow} onPress={openNotesModal} activeOpacity={0.75}>
            <Ionicons name="create-outline" size={16} color={Colors.primary} />
            <Text style={styles.notesText} numberOfLines={1}>
              {exerciseNotes[currentEx?.id ?? '']
                ? exerciseNotes[currentEx?.id ?? '']
                : 'Add exercise notes…'}
            </Text>
            <Ionicons name="chevron-forward" size={14} color={Colors.onSurfaceVariant} />
          </TouchableOpacity>
        </ScrollView>

        {/* ── Fixed Bottom Control Bar ─────────────────────────────────────────── */}
        <View style={styles.footerControlBar}>
          {/* Navigation Row */}
          <View style={styles.navigationRow}>
            {/* Previous */}
            <TouchableOpacity
              style={[styles.navArrow, currentExerciseIndex === 0 && styles.navArrowDisabled]}
              onPress={previousExercise}
              disabled={currentExerciseIndex === 0}
            >
              <Ionicons
                name="play-skip-back-sharp"
                size={18}
                color={currentExerciseIndex === 0 ? Colors.outlineVariant : Colors.onSurface}
              />
            </TouchableOpacity>

            {/* Mark Set Complete / All Done CTA */}
            <TouchableOpacity
              style={styles.completeBtnWrapper}
              activeOpacity={0.85}
              onPress={allSetsComplete ? (isLastExercise ? handleFinishWorkout : nextExercise) : handleMarkSetComplete}
              disabled={completing}
            >
              <LinearGradient
                colors={allSetsComplete
                  ? (isLastExercise ? ['#10b981', '#059669'] : ['#f59e0b', '#d97706'])
                  : Colors.primaryGradient}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={styles.completeBtn}
              >
                {setFeedbackMsg ? (
                  <Text style={styles.completeBtnText}>{setFeedbackMsg}</Text>
                ) : allSetsComplete ? (
                  <>
                    <Text style={styles.completeBtnText}>
                      {isLastExercise ? 'Finish Workout' : 'Next Exercise'}
                    </Text>
                    <Ionicons
                      name={isLastExercise ? 'trophy' : 'arrow-forward-circle'}
                      size={18} color="#fff"
                    />
                  </>
                ) : (
                  <>
                    <Text style={styles.completeBtnText}>
                      Log Set {nextIncompleteIdx + 1}
                    </Text>
                    <Ionicons name="checkmark-circle" size={18} color="#fff" />
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>

            {/* Next */}
            <TouchableOpacity
              style={[styles.navArrow, isLastExercise && styles.navArrowDisabled]}
              onPress={nextExercise}
              disabled={isLastExercise}
            >
              <Ionicons
                name="play-skip-forward-sharp"
                size={18}
                color={isLastExercise ? Colors.outlineVariant : Colors.onSurface}
              />
            </TouchableOpacity>
          </View>

          {/* Utility Row */}
          <View style={styles.utilityRow}>
            <TouchableOpacity style={styles.utilityChip} onPress={openNotesModal}>
              <Ionicons name="create-outline" size={14} color={Colors.onSurfaceVariant} />
              <Text style={styles.utilityChipText}>Notes</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.utilityChip} onPress={() => router.push('/workout-history')}>
              <Ionicons name="receipt-outline" size={14} color={Colors.onSurfaceVariant} />
              <Text style={styles.utilityChipText}>History</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.utilityChip} onPress={handleFinishWorkout}>
              <Ionicons name="flag-outline" size={14} color={Colors.error} />
              <Text style={[styles.utilityChipText, { color: Colors.error }]}>Finish</Text>
            </TouchableOpacity>

            {nextExName && (
              <TouchableOpacity style={styles.nextExBanner} onPress={nextExercise}>
                <Text style={styles.nextExText} numberOfLines={1}>Next: {nextExName}</Text>
                <Ionicons name="chevron-forward" size={13} color={Colors.onSurfaceVariant} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* ── Exercise Notes Modal ─────────────────────────────────────────────── */}
      <Modal
        animationType="slide"
        transparent
        visible={notesModalVisible}
        onRequestClose={() => setNotesModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.notesModalCard}>
            {/* Handle */}
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Exercise Notes</Text>
            <Text style={styles.modalSubtitle}>{currentEx?.name}</Text>

            <TextInput
              style={styles.notesInput}
              value={notesDraft}
              onChangeText={setNotesDraft}
              placeholder="Track form cues, PR attempts, how it felt…"
              placeholderTextColor={Colors.outlineVariant}
              multiline
              numberOfLines={5}
              maxLength={500}
              autoFocus
            />

            <View style={styles.charCount}>
              <Text style={styles.charCountText}>{notesDraft.length}/500</Text>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setNotesModalVisible(false)}>
                <Text style={styles.modalCloseText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalSaveBtn} onPress={handleSaveNotes}>
                <Text style={styles.modalSaveText}>Save Notes</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  loadingCenter: {
    flex: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.md,
  },
  loadingText: { ...Typography.bodyMd, color: Colors.onSurfaceVariant },

  // Paused overlay
  pausedOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(5,20,36,0.96)',
    zIndex: 100,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  pausedCard: {
    width: '100%', maxWidth: 340,
    backgroundColor: Colors.surfaceContainerHigh,
    borderWidth: 1, borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  pausedIcon: { fontSize: 48 },
  pausedTitle: { ...Typography.headlineMd, fontSize: 22, color: Colors.onSurface },
  pausedSubtitle: { ...Typography.bodyMd, fontSize: 13, color: Colors.onSurfaceVariant, textAlign: 'center' },
  resumeButton: { width: '100%', borderRadius: BorderRadius.xl, overflow: 'hidden' },
  resumeButtonGradient: {
    height: 52, flexDirection: 'row', justifyContent: 'center',
    alignItems: 'center', gap: Spacing.sm, borderRadius: BorderRadius.xl,
  },
  resumeButtonText: { ...Typography.headlineMd, fontSize: 16, color: '#fff' },
  abandonBtn: { paddingVertical: Spacing.sm },
  abandonBtnText: { ...Typography.labelMd, fontSize: 13, color: Colors.error },

  // Header
  focusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.containerMargin,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(51, 65, 85, 0.2)',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: Spacing.md },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  closeBtn: {
    width: 38, height: 38, borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainerHighest,
    justifyContent: 'center', alignItems: 'center',
  },
  focusMeta: { ...Typography.labelMd, fontSize: 10, color: Colors.onSurfaceVariant, textTransform: 'uppercase' },
  activeExerciseTitle: { ...Typography.headlineMd, fontSize: 18, color: Colors.primary, maxWidth: width * 0.45 },
  elapsedBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: Colors.surfaceContainerLow,
    paddingVertical: 5, paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1, borderColor: Colors.glassBorder,
  },
  elapsedText: { ...Typography.labelMd, fontSize: 12, color: Colors.onSurfaceVariant },
  pauseBtn: {
    width: 36, height: 36, borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainerHighest,
    borderWidth: 1, borderColor: Colors.glassBorder,
    justifyContent: 'center', alignItems: 'center',
  },
  pauseBtnActive: { borderColor: Colors.secondary, backgroundColor: 'rgba(74,225,118,0.1)' },

  // Main content
  mainContent: { padding: Spacing.containerMargin, gap: Spacing.md, paddingBottom: 160 },

  // Exercise visual
  exerciseVisualPanel: {},
  exerciseVisualInner: {
    height: width * 0.38,
    borderRadius: BorderRadius.xl,
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  categoryBadge: {
    position: 'absolute', top: Spacing.sm, left: Spacing.sm,
    paddingVertical: 4, paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.default,
    borderWidth: 1,
  },
  categoryBadgeText: { ...Typography.labelMd, fontSize: 11 },
  muscleInfoPanel: {
    position: 'absolute', bottom: Spacing.sm, left: Spacing.sm, right: Spacing.sm,
    backgroundColor: 'rgba(5,20,36,0.8)',
    borderRadius: BorderRadius.default,
    padding: Spacing.sm,
    gap: 2,
  },
  muscleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  primaryMuscleText: { ...Typography.labelMd, fontSize: 12, color: Colors.onSurface },
  secondaryMuscleText: { ...Typography.bodyMd, fontSize: 11, color: Colors.onSurfaceVariant },

  // Coaching note
  coachingNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: 'rgba(195,192,255,0.07)',
    borderWidth: 1,
    borderColor: Colors.primary + '30',
    borderRadius: BorderRadius.default,
    padding: Spacing.sm,
  },
  coachingNoteText: { ...Typography.bodyMd, fontSize: 12, color: Colors.onSurfaceVariant, flex: 1, lineHeight: 18 },

  // Set chips
  setProgressRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.glassBackground,
    borderWidth: 1, borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
  },
  setProgressLabel: { ...Typography.labelMd, fontSize: 12, color: Colors.onSurfaceVariant, width: 32 },
  setChipsRow: { flex: 1, flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  setProgressCount: { ...Typography.labelMd, fontSize: 12, color: Colors.onSurface, width: 32, textAlign: 'right' },

  // Stats grid
  statsGrid: { flexDirection: 'row', gap: Spacing.sm },
  statsCard: {
    flex: 1,
    backgroundColor: Colors.glassBackground,
    borderWidth: 1, borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 100,
  },
  timerCard: { flex: 1.5, flexDirection: 'row', justifyContent: 'space-between', paddingRight: Spacing.sm },
  timerTextCol: { justifyContent: 'center', gap: 4 },
  timerLabel: { ...Typography.labelMd, fontSize: 10, color: Colors.onSurfaceVariant, textTransform: 'uppercase' },
  timerDisplay: { ...Typography.displayLg, fontSize: 22, lineHeight: 26, color: Colors.secondary },
  timerCenterIcon: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center' },

  // Set log summary
  setLogCard: {
    backgroundColor: Colors.glassBackground, borderWidth: 1,
    borderColor: Colors.glassBorder, borderRadius: BorderRadius.xl,
    padding: Spacing.md,
  },
  setLogTitle: { ...Typography.labelMd, fontSize: 12, color: Colors.onSurfaceVariant, marginBottom: Spacing.sm },
  setLogTable: { gap: 6 },
  setLogHeaderRow: {
    flexDirection: 'row', paddingBottom: 4,
    borderBottomWidth: 1, borderBottomColor: 'rgba(70,69,85,0.2)',
  },
  setLogRow: { flexDirection: 'row', alignItems: 'center' },
  setLogHeaderCell: { flex: 1, ...Typography.labelMd, fontSize: 10, color: Colors.outlineVariant, textTransform: 'uppercase' },
  setLogCell: { flex: 1, ...Typography.bodyMd, fontSize: 13, color: Colors.onSurface },

  // Notes row
  notesRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: BorderRadius.default,
    padding: Spacing.md,
    borderWidth: 1, borderColor: Colors.glassBorder,
  },
  notesText: { flex: 1, ...Typography.bodyMd, fontSize: 13, color: Colors.onSurfaceVariant },

  // Footer control bar
  footerControlBar: {
    borderTopWidth: 1, borderTopColor: 'rgba(51, 65, 85, 0.15)',
    paddingHorizontal: Spacing.containerMargin,
    paddingTop: Spacing.md,
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
    backgroundColor: 'rgba(5, 20, 36, 0.97)',
    gap: Spacing.sm,
  },
  navigationRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  navArrow: {
    width: 48, height: 48, borderRadius: BorderRadius.default,
    backgroundColor: Colors.surfaceContainerHighest,
    borderWidth: 1, borderColor: Colors.glassBorder,
    justifyContent: 'center', alignItems: 'center',
  },
  navArrowDisabled: { opacity: 0.35 },
  completeBtnWrapper: { flex: 1 },
  completeBtn: {
    height: 48, borderRadius: BorderRadius.default,
    flexDirection: 'row', justifyContent: 'center',
    alignItems: 'center', gap: Spacing.sm,
  },
  completeBtnText: { ...Typography.headlineMd, fontSize: 14, color: '#ffffff' },

  utilityRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flexWrap: 'wrap' },
  utilityChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingVertical: 5, paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainerHighest,
  },
  utilityChipText: { ...Typography.labelMd, fontSize: 11, color: Colors.onSurfaceVariant },
  nextExBanner: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'flex-end', gap: 2,
  },
  nextExText: { ...Typography.labelMd, fontSize: 11, color: Colors.onSurfaceVariant, flex: 1, textAlign: 'right' },

  // Notes modal
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  notesModalCard: {
    backgroundColor: Colors.surfaceContainer,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    borderWidth: 1, borderColor: Colors.glassBorder,
    padding: Spacing.lg,
    paddingBottom: Platform.OS === 'ios' ? 40 : Spacing.lg,
    gap: Spacing.md,
  },
  modalHandle: {
    alignSelf: 'center', width: 40, height: 4,
    borderRadius: 2, backgroundColor: Colors.outlineVariant,
  },
  modalTitle: { ...Typography.headlineMd, fontSize: 18, color: Colors.onSurface },
  modalSubtitle: { ...Typography.bodyMd, fontSize: 13, color: Colors.onSurfaceVariant, marginTop: -Spacing.sm },
  notesInput: {
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1, borderColor: Colors.outlineVariant,
    borderRadius: BorderRadius.xl,
    color: Colors.onSurface,
    padding: Spacing.md,
    ...Typography.bodyMd,
    fontSize: 14,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  charCount: { alignItems: 'flex-end', marginTop: -Spacing.sm },
  charCountText: { ...Typography.labelMd, fontSize: 10, color: Colors.outlineVariant },
  modalActions: { flexDirection: 'row', gap: Spacing.md },
  modalCloseBtn: {
    flex: 1, height: 44, borderRadius: BorderRadius.default,
    borderWidth: 1, borderColor: Colors.outline,
    justifyContent: 'center', alignItems: 'center',
  },
  modalCloseText: { ...Typography.labelMd, color: Colors.onSurface },
  modalSaveBtn: {
    flex: 1, height: 44, borderRadius: BorderRadius.default,
    backgroundColor: Colors.primaryContainer,
    justifyContent: 'center', alignItems: 'center',
  },
  modalSaveText: { ...Typography.labelMd, color: Colors.onPrimaryContainer },
});
