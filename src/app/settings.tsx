import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { setBackgroundColorAsync } from 'expo-system-ui';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AuthService } from '../../services/auth.service';
import { useAuthStore } from '../../store/useAuthStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { UNIT_OPTIONS } from '../modules/user-settings/constants';
import { Colors } from '../../theme/colors';
import { Spacing, BorderRadius } from '../../theme/spacing';
import { Typography } from '../../theme/typography';

type AccountAction = 'email' | 'password' | null;

export default function SettingsScreen() {
  const router = useRouter();
  const { profile, session, signOut, updateProfile } = useAuthStore();
  const {
    hydrate,
    notificationsEnabled,
    workoutReminders,
    goalReminders,
    nutritionReminders,
    darkMode,
    unit,
    privacy,
    hydrated,
    setNotificationsEnabled,
    setWorkoutReminders,
    setGoalReminders,
    setNutritionReminders,
    setDarkMode,
    setUnit,
    setPrivacy,
  } = useSettingsStore();

  const email = session?.user?.email || profile?.username || 'athlete@fittrack.pro';
  const [accountAction, setAccountAction] = useState<AccountAction>(null);
  const [emailValue, setEmailValue] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!hydrated) return;
    setBackgroundColorAsync(darkMode ? Colors.background : '#F8FAFC').catch(() => undefined);
  }, [darkMode, hydrated]);

  useEffect(() => {
    if (profile?.is_public !== undefined && profile.is_public !== privacy.publicProfile) {
      setPrivacy({ publicProfile: profile.is_public });
    }
  }, [profile?.is_public, privacy.publicProfile, setPrivacy]);

  const openChangeEmail = () => {
    setEmailValue(email);
    setFormError(null);
    setAccountAction('email');
  };

  const openChangePassword = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setFormError(null);
    setAccountAction('password');
  };

  const validateEmail = (value: string) => {
    if (!value.trim()) return 'Email is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) return 'Enter a valid email address.';
    return null;
  };

  const validatePassword = () => {
    if (!currentPassword) return 'Current password is required.';
    if (!newPassword) return 'New password is required.';
    if (newPassword.length < 8) return 'New password must be at least 8 characters.';
    if (newPassword !== confirmPassword) return 'Passwords do not match.';
    return null;
  };

  const handleChangeEmail = async () => {
    const error = validateEmail(emailValue);
    setFormError(error);
    if (error) return;

    setIsSaving(true);
    const { error: changeError } = await AuthService.changeEmail(emailValue);
    setIsSaving(false);

    if (changeError) {
      setFormError(changeError);
      return;
    }

    Alert.alert('Email update started', 'Check your inbox to confirm the new email address.');
    setAccountAction(null);
  };

  const handleChangePassword = async () => {
    const error = validatePassword();
    setFormError(error);
    if (error) return;

    setIsSaving(true);
    const { error: updateError } = await AuthService.updatePassword(currentPassword, newPassword);
    setIsSaving(false);

    if (updateError) {
      setFormError(updateError);
      return;
    }

    Alert.alert('Password updated', 'Your password has been changed.');
    setAccountAction(null);
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to log out?', [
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

  const handleDeleteAccount = () => {
    Alert.alert('Delete Account', 'This will permanently remove your profile and all fitness data. This action cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const { error } = await AuthService.deleteAccount();
          if (error) {
            Alert.alert('Could not delete account', error);
            return;
          }
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  const handlePublicProfileChange = async (publicProfile: boolean) => {
    setPrivacy({ publicProfile });
    if (!profile) return;

    const error = await updateProfile({ is_public: publicProfile });
    if (error) {
      setPrivacy({ publicProfile: !publicProfile });
      Alert.alert('Privacy not updated', error);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style={darkMode ? 'light' : 'dark'} />
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back-sharp" size={24} color={Colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        <SectionLabel>Account</SectionLabel>
        <SettingsGroup>
          <SettingsRow
            icon="mail-outline"
            label="Email Address"
            detail={email}
            onPress={openChangeEmail}
          />
          <SettingsRow
            icon="lock-closed-outline"
            label="Change Password"
            detail="Update your sign-in credentials"
            onPress={openChangePassword}
          />
        </SettingsGroup>

        <SectionLabel>Notifications</SectionLabel>
        <SettingsGroup>
          <ToggleRow
            icon="notifications-outline"
            label="Push Notifications"
            detail="Workout, goal, and nutrition alerts"
            value={notificationsEnabled}
            disabled={!hydrated}
            onValueChange={setNotificationsEnabled}
          />
          <ToggleRow
            icon="fitness-outline"
            label="Workout Reminders"
            detail="Get reminded to train"
            value={workoutReminders}
            disabled={!hydrated || !notificationsEnabled}
            onValueChange={setWorkoutReminders}
          />
          <ToggleRow
            icon="trophy-outline"
            label="Goal Progress"
            detail="Celebrate milestones and streaks"
            value={goalReminders}
            disabled={!hydrated || !notificationsEnabled}
            onValueChange={setGoalReminders}
          />
          <ToggleRow
            icon="restaurant-outline"
            label="Nutrition Reminders"
            detail="Log meals and hit calorie targets"
            value={nutritionReminders}
            disabled={!hydrated || !notificationsEnabled}
            onValueChange={setNutritionReminders}
          />
        </SettingsGroup>

        <SectionLabel>Preferences</SectionLabel>
        <SettingsGroup>
          <ToggleRow
            icon="moon-outline"
            label="Dark Mode"
            detail={darkMode ? 'Enabled' : 'Disabled'}
            value={darkMode}
            disabled={!hydrated}
            onValueChange={setDarkMode}
          />
          <View style={styles.settingsRow}>
            <View style={styles.rowLabelInfo}>
              <Ionicons name="scale-outline" size={20} color={Colors.onSurfaceVariant} style={styles.rowIcon} />
              <View>
                <Text style={styles.rowText}>Units</Text>
                <Text style={styles.rowDetail}>Choose weight units</Text>
              </View>
            </View>
            <SegmentedControl value={unit} disabled={!hydrated} onChange={setUnit} />
          </View>
        </SettingsGroup>

        <SectionLabel>Privacy Settings</SectionLabel>
        <SettingsGroup>
          <ToggleRow
            icon="eye-outline"
            label="Public Profile"
            detail="Show your profile on leaderboards"
            value={privacy.publicProfile}
            disabled={!hydrated}
            onValueChange={handlePublicProfileChange}
          />
          <ToggleRow
            icon="time-outline"
            label="Show Workout History"
            detail="Let others view completed sessions"
            value={privacy.showWorkoutHistory}
            disabled={!hydrated || !privacy.publicProfile}
            onValueChange={(showWorkoutHistory) => setPrivacy({ showWorkoutHistory })}
          />
          <ToggleRow
            icon="body-outline"
            label="Show Activity Level"
            detail="Display your training intensity"
            value={privacy.showActivityLevel}
            disabled={!hydrated || !privacy.publicProfile}
            onValueChange={(showActivityLevel) => setPrivacy({ showActivityLevel })}
          />
          <ToggleRow
            icon="stats-chart-outline"
            label="Show Stats"
            detail="Share progress metrics publicly"
            value={privacy.showStats}
            disabled={!hydrated || !privacy.publicProfile}
            onValueChange={(showStats) => setPrivacy({ showStats })}
          />
        </SettingsGroup>

        <SectionLabel>Account Management</SectionLabel>
        <SettingsGroup>
          <SettingsRow
            icon="person-outline"
            label="Manage Profile"
            detail="Name, goals, height, weight, and age"
            onPress={() => router.push('/(tabs)/profile')}
          />
          <SettingsRow
            icon="shield-checkmark-outline"
            label="Privacy & Security"
            detail="Control visibility and account safety"
            onPress={() => Alert.alert('Privacy & Security', 'Use the toggles above to manage profile visibility and account safety.')}
          />
          <SettingsRow
            icon="log-out-outline"
            label="Sign Out"
            detail="End this session on this device"
            danger
            onPress={handleSignOut}
          />
          <SettingsRow
            icon="trash-outline"
            label="Delete Account"
            detail="Permanently remove your data"
            danger
            onPress={handleDeleteAccount}
          />
        </SettingsGroup>

        <SectionLabel>About App</SectionLabel>
        <SettingsGroup>
          <View style={styles.settingsRow}>
            <View style={styles.rowLabelInfo}>
              <Ionicons name="information-circle-outline" size={20} color={Colors.onSurfaceVariant} style={styles.rowIcon} />
              <Text style={styles.rowText}>App Version</Text>
            </View>
            <Text style={styles.versionText}>v2.4.0</Text>
          </View>
        </SettingsGroup>
      </ScrollView>

      <AccountModal
        visible={accountAction === 'email'}
        title="Change Email"
        subtitle="Enter the email address you want to use for FitTrack Pro."
        error={formError}
        loading={isSaving}
        primaryLabel="Save Email"
        onCancel={() => setAccountAction(null)}
        onPrimary={handleChangeEmail}
      >
        <ModalInput
          label="Email Address"
          value={emailValue}
          onChangeText={setEmailValue}
          placeholder="athlete@fittrack.pro"
          keyboardType="email-address"
        />
      </AccountModal>

      <AccountModal
        visible={accountAction === 'password'}
        title="Change Password"
        subtitle="Enter your current password, then choose a new one."
        error={formError}
        loading={isSaving}
        primaryLabel="Update Password"
        onCancel={() => setAccountAction(null)}
        onPrimary={handleChangePassword}
      >
        <ModalInput
          label="Current Password"
          value={currentPassword}
          onChangeText={setCurrentPassword}
          placeholder="Current password"
          secureTextEntry
        />
        <ModalInput
          label="New Password"
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder="Minimum 8 characters"
          secureTextEntry
        />
        <ModalInput
          label="Confirm New Password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          placeholder="Repeat new password"
          secureTextEntry
        />
      </AccountModal>
    </SafeAreaView>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <Text style={styles.sectionLabel}>{children}</Text>
  );
}

function SettingsGroup({ children }: { children: React.ReactNode }) {
  return <View style={styles.settingsGroup}>{children}</View>;
}

function SettingsRow({
  icon,
  label,
  detail,
  danger = false,
  onPress,
}: {
  icon: string;
  label: string;
  detail?: string;
  danger?: boolean;
  onPress?: () => void;
}) {
  return (
    <TouchableOpacity style={styles.settingsRow} onPress={onPress} disabled={!onPress}>
      <View style={styles.rowLabelInfo}>
        <Ionicons name={icon as any} size={20} color={danger ? Colors.error : Colors.onSurfaceVariant} style={styles.rowIcon} />
        <View>
          <Text style={[styles.rowText, danger && styles.dangerText]}>{label}</Text>
          {!!detail && <Text style={styles.rowDetail}>{detail}</Text>}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={16} color={Colors.onSurfaceVariant} />
    </TouchableOpacity>
  );
}

function ToggleRow({
  icon,
  label,
  detail,
  value,
  disabled = false,
  onValueChange,
}: {
  icon: string;
  label: string;
  detail?: string;
  value: boolean;
  disabled?: boolean;
  onValueChange: (value: boolean) => void | Promise<void>;
}) {
  return (
    <View style={styles.settingsRow}>
      <View style={styles.rowLabelInfo}>
        <Ionicons name={icon as any} size={20} color={Colors.onSurfaceVariant} style={styles.rowIcon} />
        <View>
          <Text style={styles.rowText}>{label}</Text>
          {!!detail && <Text style={styles.rowDetail}>{detail}</Text>}
        </View>
      </View>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={(nextValue) => {
          void onValueChange(nextValue);
        }}
        trackColor={{ false: Colors.surfaceContainerHighest, true: Colors.primaryContainer }}
        thumbColor={value ? Colors.primary : Colors.outline}
      />
    </View>
  );
}

function SegmentedControl({ value, disabled, onChange }: { value: 'kg' | 'lb'; disabled: boolean; onChange: (unit: 'kg' | 'lb') => void | Promise<void> }) {
  return (
    <View style={styles.segmentedControl}>
      {UNIT_OPTIONS.map((option) => (
        <TouchableOpacity
          key={option.key}
          disabled={disabled}
          style={[styles.segmentButton, value === option.key && styles.segmentButtonActive]}
          onPress={() => onChange(option.key)}
        >
          <Text style={[styles.segmentText, value === option.key && styles.segmentTextActive]}>{option.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function AccountModal({
  visible,
  title,
  subtitle,
  error,
  loading,
  primaryLabel,
  children,
  onCancel,
  onPrimary,
}: {
  visible: boolean;
  title: string;
  subtitle: string;
  error: string | null;
  loading: boolean;
  primaryLabel: string;
  children: React.ReactNode;
  onCancel: () => void;
  onPrimary: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalBackdrop}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalKeyboard}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{title}</Text>
            <Text style={styles.modalSubtitle}>{subtitle}</Text>
            {children}
            {!!error && (
              <View style={styles.modalError}>
                <Ionicons name="alert-circle" size={14} color={Colors.error} />
                <Text style={styles.modalErrorText}>{error}</Text>
              </View>
            )}
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalSecondary} onPress={onCancel} disabled={loading}>
                <Text style={styles.modalSecondaryText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalPrimary, loading && styles.modalPrimaryDisabled]} onPress={onPrimary} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalPrimaryText}>{primaryLabel}</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

function ModalInput({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  secureTextEntry = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'email-address';
  secureTextEntry?: boolean;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.modalInputWrapper}>
      <Text style={styles.modalInputLabel}>{label}</Text>
      <View style={[styles.modalInputRow, focused && styles.modalInputFocused]}>
        <TextInput
          style={styles.modalInput}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="rgba(212,228,250,0.28)"
          keyboardType={keyboardType}
          secureTextEntry={secureTextEntry}
          autoCapitalize="none"
          autoCorrect={false}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
      </View>
    </View>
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
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  backButton: {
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
  headerSpacer: {
    width: 40,
  },
  scrollContainer: {
    paddingHorizontal: Spacing.containerMargin,
    paddingBottom: 40,
  },
  sectionLabel: {
    ...Typography.labelMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    opacity: 0.65,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: Spacing.lg,
    marginBottom: Spacing.xs,
    marginLeft: 4,
  },
  settingsGroup: {
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    marginBottom: Spacing.md,
  },
  settingsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(70, 69, 85, 0.15)',
  },
  rowLabelInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  rowIcon: {
    marginRight: Spacing.md,
  },
  rowText: {
    ...Typography.bodyLg,
    fontFamily: 'Inter-SemiBold',
    fontSize: 15,
    color: Colors.onSurface,
  },
  rowDetail: {
    ...Typography.bodyMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  dangerText: {
    color: Colors.error,
  },
  versionText: {
    ...Typography.labelMd,
    color: Colors.onSurfaceVariant,
    fontSize: 12,
  },
  segmentedControl: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainerHighest,
    gap: 3,
  },
  segmentButton: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: BorderRadius.full,
  },
  segmentButtonActive: {
    backgroundColor: Colors.primaryContainer,
  },
  segmentText: {
    ...Typography.labelMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
  },
  segmentTextActive: {
    color: '#ffffff',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.62)',
    justifyContent: 'center',
    paddingHorizontal: Spacing.containerMargin,
  },
  modalKeyboard: {
    width: '100%',
  },
  modalCard: {
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
  },
  modalTitle: {
    ...Typography.headlineMd,
    fontSize: 20,
    color: Colors.onSurface,
    marginBottom: 4,
  },
  modalSubtitle: {
    ...Typography.bodyMd,
    fontSize: 13,
    color: Colors.onSurfaceVariant,
    marginBottom: Spacing.md,
  },
  modalInputWrapper: {
    marginBottom: Spacing.md,
  },
  modalInputLabel: {
    ...Typography.labelMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 6,
    marginLeft: 2,
  },
  modalInputRow: {
    height: 52,
    borderRadius: BorderRadius.default,
    backgroundColor: 'rgba(18,33,49,0.5)',
    borderWidth: 1.5,
    borderColor: Colors.outlineVariant,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
  },
  modalInputFocused: {
    borderColor: Colors.primary,
    backgroundColor: 'rgba(18,33,49,0.7)',
  },
  modalInput: {
    color: Colors.onSurface,
    ...Typography.bodyMd,
    fontSize: 15,
  },
  modalError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,180,171,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,180,171,0.25)',
    borderRadius: BorderRadius.default,
    padding: Spacing.sm,
    marginBottom: Spacing.md,
  },
  modalErrorText: {
    ...Typography.bodyMd,
    fontSize: 12,
    color: Colors.error,
    flex: 1,
  },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  modalSecondary: {
    flex: 1,
    height: 52,
    borderRadius: BorderRadius.default,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    backgroundColor: 'rgba(39,54,71,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalSecondaryText: {
    ...Typography.labelMd,
    color: Colors.onSurface,
  },
  modalPrimary: {
    flex: 1.4,
    height: 52,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.primaryContainer,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalPrimaryDisabled: {
    opacity: 0.55,
  },
  modalPrimaryText: {
    ...Typography.labelMd,
    color: '#ffffff',
  },
});
