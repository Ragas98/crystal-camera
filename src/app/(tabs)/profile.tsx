import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../../store/useAuthStore';
import { useSettingsStore } from '../../../store/useSettingsStore';
import { Colors } from '../../../theme/colors';
import { Spacing, BorderRadius } from '../../../theme/spacing';
import { Typography } from '../../../theme/typography';
import {
  ACTIVITY_LEVELS,
  DEFAULT_PROFILE_FORM,
  FITNESS_GOALS,
  GENDERS,
} from '../../modules/user-settings/constants';
import {
  formatNumber,
  getInitials,
  getLabel,
  kgToLb,
  parsePositiveNumber,
} from '../../modules/user-settings/utils';

type ProfileForm = typeof DEFAULT_PROFILE_FORM;
type ProfileErrors = Partial<Record<keyof ProfileForm, string>>;

export default function ProfileScreen() {
  const router = useRouter();
  const { profile, updateProfile, refreshProfile, signOut } = useAuthStore();
  const { hydrate, unit, profileAge, setProfileAge, hydrated } = useSettingsStore();

  const [form, setForm] = useState<ProfileForm>(DEFAULT_PROFILE_FORM);
  const initialFormRef = useRef<ProfileForm>(DEFAULT_PROFILE_FORM);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [hasInteracted, setHasInteracted] = useState(false);

  const syncInitialForm = useCallback(() => {
    const nextForm = {
      fullName: profile?.display_name || '',
      username: profile?.username || '',
      gender: profile?.gender || '',
      fitnessGoal: profile?.fitness_goal || 'general_fitness',
      activityLevel: profile?.activity_level || 'moderately_active',
      heightCm: profile?.height_cm ? String(profile.height_cm) : '',
      weight: profile?.weight_kg ? String(unit === 'lb' ? Math.round(kgToLb(profile.weight_kg)) : profile.weight_kg) : '',
      age: profileAge ? String(profileAge) : '',
    };

    initialFormRef.current = nextForm;
    setForm(nextForm);
  }, [profile, profileAge, unit]);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (hasInteracted) return;
    const frame = requestAnimationFrame(syncInitialForm);
    return () => cancelAnimationFrame(frame);
  }, [hasInteracted, syncInitialForm]);

  const weightUnit = unit === 'lb' ? 'lb' : 'kg';
  const heightUnit = 'cm';
  const heightCm = parsePositiveNumber(form.heightCm);
  const weightValue = parsePositiveNumber(form.weight);
  const weightKg = weightValue === null ? null : (unit === 'lb' ? weightValue / 2.20462 : weightValue);
  const age = parsePositiveNumber(form.age);
  const bmi = heightCm && weightKg ? (weightKg / ((heightCm / 100) ** 2)).toFixed(1) : '—';

  const updateField = (key: keyof ProfileForm) => (value: string) => {
    setForm(current => ({ ...current, [key]: value } as ProfileForm));
    setHasInteracted(true);
    if (errors[key]) {
      setErrors(current => ({ ...current, [key]: undefined }));
    }
  };

  const validateForm = (): ProfileErrors => {
    const nextErrors: ProfileErrors = {};

    if (!form.fullName.trim()) nextErrors.fullName = 'Full name is required.';
    if (form.username && !/^[a-zA-Z0-9_.-]{3,30}$/.test(form.username.trim())) {
      nextErrors.username = 'Use 3-30 letters, numbers, underscores, dots, or hyphens.';
    }

    if (heightCm === null || heightCm < 120 || heightCm > 230) {
      nextErrors.heightCm = 'Enter a height between 120 and 230 cm.';
    }

    if (weightValue === null) {
      nextErrors.weight = 'Weight is required.';
    } else if (weightKg !== null && (weightKg < 25 || weightKg > 300)) {
      nextErrors.weight = unit === 'lb' ? 'Enter a weight between 55 and 660 lb.' : 'Enter a weight between 25 and 300 kg.';
    }

    if (age === null || age < 13 || age > 100) nextErrors.age = 'Enter an age between 13 and 100.';

    return nextErrors;
  };

  const handleSave = async () => {
    const nextErrors = validateForm();
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0 || weightKg === null || heightCm === null || age === null) return;

    const error = await updateProfile({
      display_name: form.fullName.trim(),
      username: form.username.trim() || undefined,
      gender: form.gender || null,
      height_cm: Math.round(heightCm),
      weight_kg: Number(weightKg.toFixed(1)),
      fitness_goal: form.fitnessGoal,
      activity_level: form.activityLevel,
    });

    if (error) {
      Alert.alert('Profile not updated', error);
      return;
    }

    await setProfileAge(Math.round(age));
    await refreshProfile();
    setHasInteracted(false);
    Alert.alert('Profile saved', 'Your athlete profile is up to date.');
  };

  const handleReset = () => {
    setForm(initialFormRef.current);
    setErrors({});
    setHasInteracted(false);
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to log out of your athlete profile?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  const name = profile?.display_name || form.fullName || 'Athlete';
  const goal = getLabel(FITNESS_GOALS, profile?.fitness_goal || form.fitnessGoal);
  const activity = getLabel(ACTIVITY_LEVELS, profile?.activity_level || form.activityLevel);
  const displayWeight = profile?.weight_kg ? (unit === 'lb' ? Math.round(kgToLb(profile.weight_kg)) : profile.weight_kg) : Number(form.weight || 0);
  const displayHeight = profile?.height_cm || Number(form.heightCm || 0);
  const displayBmi = profile?.weight_kg && profile?.height_cm
    ? (profile.weight_kg / ((profile.height_cm / 100) ** 2)).toFixed(1)
    : bmi;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Athlete Profile</Text>
        <TouchableOpacity style={styles.iconButton} onPress={() => router.push('/settings')}>
          <Ionicons name="settings-outline" size={22} color={Colors.onSurface} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
        keyboardVerticalOffset={90}
      >
        <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
          <View style={styles.profileCard}>
            <View style={styles.avatarContainer}>
              <Text style={styles.avatarText}>{getInitials(name)}</Text>
            </View>
            <Text style={styles.userName}>{name}</Text>
            <Text style={styles.userGoal}>{goal} · {activity}</Text>
          </View>

          <View style={styles.statsGrid}>
            <StatCard label="Weight" value={formatNumber(displayWeight, unit === 'lb' ? 0 : 1)} unit={weightUnit} />
            <StatCard label="Height" value={formatNumber(displayHeight, 0)} unit={heightUnit} />
            <StatCard label="BMI" value={displayBmi} unit="Score" />
          </View>

          <SectionTitle title="Personal Information" />
          <View style={styles.card}>
            <ProfileInput
              label="Full Name"
              value={form.fullName}
              onChangeText={updateField('fullName')}
              placeholder="Alex Johnson"
              error={errors.fullName}
              autoCapitalize="words"
            />
            <ProfileInput
              label="Username"
              value={form.username}
              onChangeText={updateField('username')}
              placeholder="alex_lifts"
              error={errors.username}
            />
            <View style={styles.choiceGrid}>
              {GENDERS.map(gender => (
                <ChoiceChip
                  key={gender.key}
                  label={gender.label}
                  selected={form.gender === gender.key}
                  onPress={() => updateField('gender')(gender.key)}
                />
              ))}
            </View>
          </View>

          <SectionTitle title="Fitness Goals" />
          <View style={styles.card}>
            <Text style={styles.subLabel}>Primary Goal</Text>
            <View style={styles.optionList}>
              {FITNESS_GOALS.map(goalOption => (
                <OptionCard
                  key={goalOption.key}
                  label={goalOption.label}
                  desc={goalOption.desc}
                  selected={form.fitnessGoal === goalOption.key}
                  onPress={() => updateField('fitnessGoal')(goalOption.key)}
                />
              ))}
            </View>

            <Text style={[styles.subLabel, styles.subLabelMargin]}>Activity Level</Text>
            <View style={styles.optionList}>
              {ACTIVITY_LEVELS.map(activityOption => (
                <OptionCard
                  key={activityOption.key}
                  label={activityOption.label}
                  desc={activityOption.desc}
                  selected={form.activityLevel === activityOption.key}
                  onPress={() => updateField('activityLevel')(activityOption.key)}
                />
              ))}
            </View>
          </View>

          <SectionTitle title="Body Metrics" />
          <View style={styles.card}>
            <View style={styles.metricsRow}>
              <ProfileInput
                label="Height (cm)"
                value={form.heightCm}
                onChangeText={updateField('heightCm')}
                placeholder="180"
                keyboardType="numeric"
                error={errors.heightCm}
              />
              <ProfileInput
                label={`Weight (${weightUnit})`}
                value={form.weight}
                onChangeText={updateField('weight')}
                placeholder={unit === 'lb' ? '175' : '80'}
                keyboardType="decimal-pad"
                error={errors.weight}
              />
            </View>
            <ProfileInput
              label="Age"
              value={form.age}
              onChangeText={updateField('age')}
              placeholder="30"
              keyboardType="numeric"
              error={errors.age}
            />
          </View>

          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.secondaryAction} onPress={handleReset} disabled={!hasInteracted}>
              <Text style={[styles.secondaryActionText, !hasInteracted && styles.disabledText]}>Reset</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryAction, (!hasInteracted || !hydrated) && styles.disabledAction]}
              onPress={handleSave}
              disabled={!hasInteracted || !hydrated}
            >
              <Text style={styles.primaryActionText}>Save Changes</Text>
              <Ionicons name="arrow-forward" size={18} color="#fff" />
            </TouchableOpacity>
          </View>

          <SectionTitle title="Achievements" />
          <View style={styles.achievementsList}>
            <Achievement icon="flame" name="7 Day Streak" desc="Trained 7 days in a row" color={Colors.tertiary} />
            <Achievement icon="trophy" name="100k Calories" desc="Burned 100,000 kcal total" color={Colors.secondary} />
            <Achievement icon="checkmark-circle" name="First Workout" desc="Completed first session" color={Colors.primary} />
          </View>

          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={20} color={Colors.error} />
            <Text style={styles.logoutText}>Sign Out Account</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function SectionTitle({ title }: { title: string }) {
  return <Text style={styles.sectionTitle}>{title}</Text>;
}

function StatCard({ label, value, unit }: { label: string; value: string | number; unit: string }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statUnit}>{unit}</Text>
    </View>
  );
}

function ProfileInput({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  keyboardType = 'default',
  autoCapitalize = 'none',
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  error?: string;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad' | 'email-address';
  autoCapitalize?: 'none' | 'sentences' | 'words';
}) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.inputWrapper}>
      <Text style={styles.inputLabel}>{label}</Text>
      <View style={[styles.inputRow, focused && styles.inputFocused, !!error && styles.inputErrored]}>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="rgba(212,228,250,0.28)"
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
      </View>
      {!!error && (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle" size={12} color={Colors.error} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
    </View>
  );
}

function ChoiceChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity
      style={[styles.choiceChip, selected && styles.choiceChipActive]}
      onPress={onPress}
    >
      <Text style={[styles.choiceText, selected && styles.choiceTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

function OptionCard({
  label,
  desc,
  selected,
  onPress,
}: {
  label: string;
  desc: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={[styles.optionCard, selected && styles.optionCardActive]} onPress={onPress}>
      <View style={styles.optionContent}>
        <Text style={styles.optionLabel}>{label}</Text>
        <Text style={styles.optionDesc}>{desc}</Text>
      </View>
      <Ionicons name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={selected ? Colors.primary : Colors.onSurfaceVariant} />
    </TouchableOpacity>
  );
}

function Achievement({ icon, name, desc, color }: { icon: string; name: string; desc: string; color: string }) {
  return (
    <View style={styles.achievementCard}>
      <View style={[styles.badgeIconBox, { backgroundColor: `${color}15` }]}>
        <Ionicons name={icon as any} size={20} color={color} />
      </View>
      <View style={styles.badgeInfo}>
        <Text style={styles.badgeName}>{name}</Text>
        <Text style={styles.badgeDesc}>{desc}</Text>
      </View>
      <Ionicons name="checkmark-sharp" size={18} color={Colors.secondary} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.containerMargin,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  headerTitle: {
    ...Typography.headlineLgMobile,
    color: Colors.onSurface,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.surfaceContainerHigh,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContainer: {
    paddingHorizontal: Spacing.containerMargin,
    paddingBottom: 120,
  },
  profileCard: {
    alignItems: 'center',
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  avatarContainer: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: Colors.primaryContainer,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  avatarText: {
    ...Typography.displayLg,
    fontSize: 36,
    lineHeight: 44,
    color: '#ffffff',
  },
  userName: {
    ...Typography.headlineMd,
    color: Colors.onSurface,
    textAlign: 'center',
  },
  userGoal: {
    ...Typography.bodyMd,
    fontSize: 13,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
    textAlign: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 92,
  },
  statLabel: {
    ...Typography.labelMd,
    fontSize: 10,
    color: Colors.onSurfaceVariant,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  statValue: {
    ...Typography.headlineMd,
    fontSize: 22,
    color: Colors.onSurface,
  },
  statUnit: {
    ...Typography.bodyMd,
    fontSize: 10,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  sectionTitle: {
    ...Typography.headlineMd,
    fontSize: 18,
    color: Colors.onSurface,
    marginTop: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  card: {
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  inputWrapper: {
    marginBottom: Spacing.md,
  },
  inputLabel: {
    ...Typography.labelMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 6,
    marginLeft: 2,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderRadius: BorderRadius.default,
    backgroundColor: 'rgba(18,33,49,0.5)',
    borderWidth: 1.5,
    borderColor: Colors.outlineVariant,
    paddingHorizontal: Spacing.md,
  },
  inputFocused: {
    borderColor: Colors.primary,
    backgroundColor: 'rgba(18,33,49,0.7)',
  },
  inputErrored: {
    borderColor: Colors.error,
  },
  input: {
    flex: 1,
    color: Colors.onSurface,
    ...Typography.bodyMd,
    fontSize: 15,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginLeft: 2,
    gap: 4,
  },
  errorText: {
    ...Typography.bodyMd,
    fontSize: 11,
    color: Colors.error,
  },
  choiceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  choiceChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    backgroundColor: 'rgba(39,54,71,0.25)',
  },
  choiceChipActive: {
    borderColor: Colors.primary,
    backgroundColor: 'rgba(99,102,241,0.12)',
  },
  choiceText: {
    ...Typography.labelMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
  },
  choiceTextActive: {
    color: Colors.primary,
  },
  subLabel: {
    ...Typography.labelMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    opacity: 0.75,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: Spacing.sm,
  },
  subLabelMargin: {
    marginTop: Spacing.lg,
  },
  optionList: {
    gap: Spacing.sm,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.default,
    borderWidth: 1.5,
    borderColor: Colors.outlineVariant,
    backgroundColor: 'rgba(18,33,49,0.3)',
  },
  optionCardActive: {
    borderColor: Colors.primary,
    backgroundColor: 'rgba(99,102,241,0.08)',
  },
  optionContent: {
    flex: 1,
  },
  optionLabel: {
    ...Typography.bodyMd,
    fontFamily: 'Inter-SemiBold',
    fontSize: 14,
    color: Colors.onSurface,
  },
  optionDesc: {
    ...Typography.bodyMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
    marginTop: 1,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  secondaryAction: {
    flex: 1,
    height: 52,
    borderRadius: BorderRadius.default,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    backgroundColor: 'rgba(39,54,71,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryActionText: {
    ...Typography.labelMd,
    color: Colors.onSurface,
  },
  primaryAction: {
    flex: 2,
    height: 52,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.primaryContainer,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.sm,
    shadowColor: Colors.primaryContainer,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  primaryActionText: {
    ...Typography.labelMd,
    color: '#ffffff',
  },
  disabledAction: {
    opacity: 0.55,
  },
  disabledText: {
    opacity: 0.45,
  },
  achievementsList: {
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  achievementCard: {
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badgeIconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  badgeInfo: {
    flex: 1,
  },
  badgeName: {
    ...Typography.bodyLg,
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
    color: Colors.onSurface,
  },
  badgeDesc: {
    ...Typography.bodyMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
  },
  logoutBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.xs,
    height: 52,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: 'rgba(255, 180, 171, 0.3)',
    backgroundColor: 'rgba(255, 180, 171, 0.05)',
  },
  logoutText: {
    ...Typography.labelMd,
    color: Colors.error,
  },
});
