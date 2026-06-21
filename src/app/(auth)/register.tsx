import React, { useState } from 'react';
import {
  StyleSheet, Text, View, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../../store/useAuthStore';
import { Colors } from '../../../theme/colors';
import { Spacing, BorderRadius } from '../../../theme/spacing';
import { Typography } from '../../../theme/typography';

// ─── Steps ────────────────────────────────────────────────────────────────────
type Step = 'account' | 'profile' | 'goals';

const STEPS: Step[] = ['account', 'profile', 'goals'];
const STEP_LABELS = ['Account', 'Profile', 'Goals'];

// ─── Validation ────────────────────────────────────────────────────────────────
function validate(step: Step, form: FormState): Partial<Record<keyof FormState, string>> {
  const errs: Partial<Record<keyof FormState, string>> = {};
  if (step === 'account') {
    if (!form.email.trim()) errs.email = 'Email is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      errs.email = 'Enter a valid email address.';
    if (!form.password) errs.password = 'Password is required.';
    else if (form.password.length < 8)
      errs.password = 'Minimum 8 characters required.';
    if (!form.confirmPassword) errs.confirmPassword = 'Please confirm your password.';
    else if (form.password !== form.confirmPassword)
      errs.confirmPassword = 'Passwords do not match.';
  }
  if (step === 'profile') {
    if (!form.fullName.trim()) errs.fullName = 'Full name is required.';
    if (form.username && !/^[a-zA-Z0-9_.-]{3,30}$/.test(form.username))
      errs.username = 'Username: 3-30 chars, letters/numbers/_.-';
  }
  return errs;
}

interface FormState {
  email: string;
  password: string;
  confirmPassword: string;
  fullName: string;
  username: string;
  fitnessGoal: string;
  activityLevel: string;
}

const FITNESS_GOALS = [
  { key: 'muscle_gain',    label: '💪 Muscle Gain',    desc: 'Build size & strength' },
  { key: 'weight_loss',    label: '🔥 Fat Loss',        desc: 'Lean out & cut' },
  { key: 'strength',       label: '🏋️ Get Stronger',   desc: 'Increase 1RM lifts' },
  { key: 'endurance',      label: '🏃 Endurance',       desc: 'Run faster, longer' },
  { key: 'general_fitness',label: '⚡ General Fitness', desc: 'Stay active & healthy' },
];

const ACTIVITY_LEVELS = [
  { key: 'sedentary',         label: 'Sedentary',         desc: 'Desk job, minimal activity' },
  { key: 'lightly_active',    label: 'Lightly Active',    desc: '1-3 workouts / week' },
  { key: 'moderately_active', label: 'Moderately Active', desc: '3-5 workouts / week' },
  { key: 'very_active',       label: 'Very Active',       desc: '6-7 workouts / week' },
  { key: 'extra_active',      label: 'Athlete',           desc: 'Twice daily training' },
];

// ─── Register Screen ──────────────────────────────────────────────────────────
export default function RegisterScreen() {
  const router = useRouter();
  const { register, isLoading } = useAuthStore();

  const [currentStep, setCurrentStep] = useState<Step>('account');
  const [form, setForm] = useState<FormState>({
    email: '',
    password: '',
    confirmPassword: '',
    fullName: '',
    username: '',
    fitnessGoal: 'muscle_gain',
    activityLevel: 'moderately_active',
  });
  const [showPw, setShowPw]          = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors]           = useState<Partial<Record<keyof FormState, string>>>({});
  const [formError, setFormError]     = useState<string | null>(null);
  const [success, setSuccess]         = useState(false);

  const update = (key: keyof FormState) => (val: string) => {
    setForm(f => ({ ...f, [key]: val }));
    if (errors[key]) setErrors(e => ({ ...e, [key]: undefined }));
    if (formError)   setFormError(null);
  };

  // ── Step progress ──────────────────────────────────────────────────────────
  const currentIndex = STEPS.indexOf(currentStep);

  const goNext = () => {
    const stepErrors = validate(currentStep, form);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }
    setErrors({});
    const next = STEPS[currentIndex + 1];
    if (next) setCurrentStep(next);
  };

  const goBack = () => {
    const prev = STEPS[currentIndex - 1];
    if (prev) setCurrentStep(prev);
  };

  // ── Submit ─────────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    const error = await register({
      email: form.email,
      password: form.password,
      fullName: form.fullName,
      username: form.username || undefined,
    });

    if (error) {
      setFormError(error);
      setCurrentStep('account');
    } else {
      setSuccess(true);
    }
  };

  // ── Password strength ──────────────────────────────────────────────────────
  const pwStrength = (() => {
    const pw = form.password;
    if (!pw) return 0;
    let score = 0;
    if (pw.length >= 8)  score++;
    if (pw.length >= 12) score++;
    if (/[A-Z]/.test(pw))   score++;
    if (/[0-9]/.test(pw))   score++;
    if (/[^a-zA-Z0-9]/.test(pw)) score++;
    return Math.min(score, 4);
  })();
  const strengthLabels = ['', 'Weak', 'Fair', 'Good', 'Strong'];
  const strengthColors = ['', '#F87171', '#FBBF24', '#34D399', '#6366F1'];

  // ── Success view ───────────────────────────────────────────────────────────
  if (success) {
    return (
      <View style={styles.successContainer}>
        <LinearGradient colors={['#030B14', '#071A2E']} style={StyleSheet.absoluteFill} />
        <View style={styles.successIcon}>
          <LinearGradient
            colors={Colors.primaryGradient as [string, string]}
            style={styles.successIconGrad}
          >
            <Ionicons name="checkmark-sharp" size={40} color="#fff" />
          </LinearGradient>
        </View>
        <Text style={styles.successTitle}>Welcome to FitTrack!</Text>
        <Text style={styles.successBody}>
          Check your email to verify your account, then log in to start your journey.
        </Text>
        <TouchableOpacity style={styles.successBtn} onPress={() => router.replace('/(auth)/login')}>
          <LinearGradient
            colors={Colors.primaryGradient as [string, string]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.successBtnGrad}
          >
            <Text style={styles.successBtnText}>Go to Login</Text>
            <Ionicons name="arrow-forward" size={18} color="#fff" />
          </LinearGradient>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <LinearGradient colors={['#030B14', '#071A2E']} style={StyleSheet.absoluteFill} />

      {/* Step Progress Bar */}
      <View style={styles.progressContainer}>
        {STEPS.map((s, i) => (
          <React.Fragment key={s}>
            <View style={styles.stepItem}>
              <View style={[
                styles.stepCircle,
                i <= currentIndex && styles.stepCircleActive,
                i < currentIndex && styles.stepCircleDone,
              ]}>
                {i < currentIndex
                  ? <Ionicons name="checkmark" size={14} color="#fff" />
                  : <Text style={[styles.stepNum, i === currentIndex && styles.stepNumActive]}>
                      {i + 1}
                    </Text>
                }
              </View>
              <Text style={[
                styles.stepLabel,
                i === currentIndex && styles.stepLabelActive,
              ]}>
                {STEP_LABELS[i]}
              </Text>
            </View>
            {i < STEPS.length - 1 && (
              <View style={[styles.stepConnector, i < currentIndex && styles.stepConnectorDone]} />
            )}
          </React.Fragment>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.stepTitle}>
          {currentStep === 'account' && 'Create Account'}
          {currentStep === 'profile' && 'Your Profile'}
          {currentStep === 'goals' && 'Set Your Goals'}
        </Text>
        <Text style={styles.stepSub}>
          {currentStep === 'account' && 'Secure your athlete account'}
          {currentStep === 'profile' && 'Help us personalize your experience'}
          {currentStep === 'goals' && 'We\'ll tailor your plan accordingly'}
        </Text>

        {/* Form Error Banner */}
        {formError && (
          <View style={styles.errorBanner}>
            <Ionicons name="warning-outline" size={16} color="#FCA5A5" />
            <Text style={styles.errorBannerText}>{formError}</Text>
          </View>
        )}

        {/* ── Step 1: Account ──────────────────────────────────────────────── */}
        {currentStep === 'account' && (
          <View>
            <AuthInput
              label="Email Address" value={form.email}
              onChangeText={update('email')} keyboardType="email-address"
              placeholder="athlete@fittrack.pro" error={errors.email}
            />
            <AuthInput
              label="Password" value={form.password}
              onChangeText={update('password')} placeholder="Min. 8 characters"
              secureTextEntry={!showPw} error={errors.password}
              rightElement={
                <TouchableOpacity onPress={() => setShowPw(p => !p)}>
                  <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'}
                    size={18} color={Colors.onSurfaceVariant} />
                </TouchableOpacity>
              }
            />

            {/* Password Strength Meter */}
            {form.password.length > 0 && (
              <View style={styles.strengthMeter}>
                <View style={styles.strengthBars}>
                  {[1,2,3,4].map(i => (
                    <View key={i} style={[
                      styles.strengthBar,
                      { backgroundColor: i <= pwStrength
                          ? strengthColors[pwStrength]
                          : Colors.surfaceContainerHighest },
                    ]} />
                  ))}
                </View>
                <Text style={[styles.strengthLabel, { color: strengthColors[pwStrength] }]}>
                  {strengthLabels[pwStrength]}
                </Text>
              </View>
            )}

            <AuthInput
              label="Confirm Password" value={form.confirmPassword}
              onChangeText={update('confirmPassword')} placeholder="Repeat password"
              secureTextEntry={!showConfirm} error={errors.confirmPassword}
              rightElement={
                <TouchableOpacity onPress={() => setShowConfirm(p => !p)}>
                  <Ionicons name={showConfirm ? 'eye-off-outline' : 'eye-outline'}
                    size={18} color={Colors.onSurfaceVariant} />
                </TouchableOpacity>
              }
            />
          </View>
        )}

        {/* ── Step 2: Profile ──────────────────────────────────────────────── */}
        {currentStep === 'profile' && (
          <View>
            <AuthInput
              label="Full Name" value={form.fullName}
              onChangeText={update('fullName')} placeholder="Alex Johnson"
              autoCapitalize="sentences" error={errors.fullName}
            />
            <AuthInput
              label="Username (optional)" value={form.username}
              onChangeText={update('username')} placeholder="alex_lifts"
              error={errors.username}
            />
            <View style={styles.tipBox}>
              <Ionicons name="information-circle-outline" size={16} color={Colors.primary} />
              <Text style={styles.tipText}>
                Your username is public. You can change it later in Settings.
              </Text>
            </View>
          </View>
        )}

        {/* ── Step 3: Goals ────────────────────────────────────────────────── */}
        {currentStep === 'goals' && (
          <View>
            <Text style={styles.sectionLabel}>Primary Goal</Text>
            {FITNESS_GOALS.map(g => (
              <TouchableOpacity
                key={g.key}
                style={[styles.optionCard, form.fitnessGoal === g.key && styles.optionCardActive]}
                onPress={() => update('fitnessGoal')(g.key)}
              >
                <View style={styles.optionContent}>
                  <Text style={styles.optionLabel}>{g.label}</Text>
                  <Text style={styles.optionDesc}>{g.desc}</Text>
                </View>
                {form.fitnessGoal === g.key && (
                  <Ionicons name="checkmark-circle" size={22} color={Colors.primary} />
                )}
              </TouchableOpacity>
            ))}

            <Text style={[styles.sectionLabel, { marginTop: Spacing.lg }]}>Activity Level</Text>
            {ACTIVITY_LEVELS.map(a => (
              <TouchableOpacity
                key={a.key}
                style={[styles.optionCard, form.activityLevel === a.key && styles.optionCardActive]}
                onPress={() => update('activityLevel')(a.key)}
              >
                <View style={styles.optionContent}>
                  <Text style={styles.optionLabel}>{a.label}</Text>
                  <Text style={styles.optionDesc}>{a.desc}</Text>
                </View>
                {form.activityLevel === a.key && (
                  <Ionicons name="checkmark-circle" size={22} color={Colors.primary} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* ── Navigation Buttons ────────────────────────────────────────────── */}
        <View style={styles.navRow}>
          {currentIndex > 0 && (
            <TouchableOpacity style={styles.backBtn} onPress={goBack}>
              <Ionicons name="arrow-back" size={20} color={Colors.onSurface} />
              <Text style={styles.backBtnText}>Back</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.nextWrapper, currentIndex === 0 && { flex: 1 }]}
            activeOpacity={0.85}
            onPress={currentStep === 'goals' ? handleSubmit : goNext}
            disabled={isLoading}
          >
            <LinearGradient
              colors={Colors.primaryGradient as [string, string]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.nextBtn}
            >
              {isLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Text style={styles.nextBtnText}>
                    {currentStep === 'goals' ? 'Create Account' : 'Continue'}
                  </Text>
                  <Ionicons
                    name={currentStep === 'goals' ? 'flash' : 'arrow-forward'}
                    size={18} color="#fff"
                  />
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Sign In Link */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Already have an account? </Text>
          <TouchableOpacity onPress={() => router.replace('/(auth)/login')}>
            <Text style={styles.footerLink}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ─── Inline Input Component (same as login screen) ──────────────────────────
interface InputProps {
  label: string; value: string; onChangeText: (v: string) => void;
  placeholder?: string; secureTextEntry?: boolean;
  keyboardType?: 'default' | 'email-address';
  error?: string; rightElement?: React.ReactNode;
  autoCapitalize?: 'none' | 'sentences';
}
function AuthInput({ label, value, onChangeText, placeholder, secureTextEntry,
  keyboardType = 'default', error, rightElement, autoCapitalize = 'none' }: InputProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ marginBottom: Spacing.md }}>
      <Text style={iStyles.label}>{label}</Text>
      <View style={[iStyles.row, focused && iStyles.focused, !!error && iStyles.errored]}>
        <TextInput style={iStyles.input} value={value} onChangeText={onChangeText}
          placeholder={placeholder} placeholderTextColor="rgba(212,228,250,0.25)"
          secureTextEntry={secureTextEntry} keyboardType={keyboardType}
          autoCapitalize={autoCapitalize} autoCorrect={false}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} />
        {rightElement}
      </View>
      {!!error && (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 4 }}>
          <Ionicons name="alert-circle" size={12} color="#F87171" />
          <Text style={{ ...Typography.bodyMd, fontSize: 11, color: '#F87171' }}>{error}</Text>
        </View>
      )}
    </View>
  );
}
const iStyles = StyleSheet.create({
  label: { ...Typography.labelMd, fontSize: 11, color: Colors.onSurfaceVariant,
    textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6, marginLeft: 2 },
  row: { flexDirection: 'row', alignItems: 'center', height: 52,
    borderRadius: BorderRadius.default, backgroundColor: 'rgba(18,33,49,0.5)',
    borderWidth: 1.5, borderColor: Colors.outlineVariant, paddingHorizontal: Spacing.md },
  input: { flex: 1, color: Colors.onSurface, ...Typography.bodyMd, fontSize: 15 },
  focused: { borderColor: Colors.primary, backgroundColor: 'rgba(18,33,49,0.7)' },
  errored: { borderColor: '#F87171' },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#030B14' },
  progressContainer: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingHorizontal: Spacing.containerMargin, paddingBottom: Spacing.md,
    gap: 0,
  },
  stepItem: { alignItems: 'center', gap: 4 },
  stepCircle: {
    width: 32, height: 32, borderRadius: 16, borderWidth: 2,
    borderColor: Colors.outlineVariant, backgroundColor: 'transparent',
    justifyContent: 'center', alignItems: 'center',
  },
  stepCircleActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryContainer },
  stepCircleDone: { borderColor: Colors.primary, backgroundColor: Colors.primary },
  stepNum: { ...Typography.labelMd, fontSize: 12, color: Colors.onSurfaceVariant },
  stepNumActive: { color: Colors.onPrimaryContainer },
  stepLabel: { ...Typography.labelMd, fontSize: 10, color: Colors.onSurfaceVariant, opacity: 0.5 },
  stepLabelActive: { color: Colors.primary, opacity: 1 },
  stepConnector: { flex: 1, height: 2, backgroundColor: Colors.outlineVariant,
    opacity: 0.3, marginBottom: 14 },
  stepConnectorDone: { backgroundColor: Colors.primary, opacity: 0.6 },
  scroll: {
    flexGrow: 1, paddingHorizontal: Spacing.containerMargin,
    paddingTop: Spacing.md, paddingBottom: 40,
  },
  stepTitle: { ...Typography.headlineMd, fontSize: 26, color: Colors.onSurface, marginBottom: 4 },
  stepSub: { ...Typography.bodyMd, fontSize: 13, color: Colors.onSurfaceVariant, marginBottom: Spacing.lg },
  errorBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(248,113,113,0.08)', borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.2)', borderRadius: BorderRadius.default,
    paddingVertical: 10, paddingHorizontal: 12, marginBottom: Spacing.md,
  },
  errorBannerText: { ...Typography.bodyMd, fontSize: 13, color: '#FCA5A5', flex: 1 },
  strengthMeter: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginBottom: Spacing.md, marginTop: -Spacing.sm,
  },
  strengthBars: { flexDirection: 'row', gap: 4, flex: 1 },
  strengthBar: { flex: 1, height: 3, borderRadius: 2 },
  strengthLabel: { ...Typography.labelMd, fontSize: 11, minWidth: 45, textAlign: 'right' },
  tipBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    backgroundColor: 'rgba(99,102,241,0.06)', borderRadius: BorderRadius.default,
    padding: Spacing.md, borderWidth: 1, borderColor: 'rgba(99,102,241,0.12)',
    marginBottom: Spacing.md,
  },
  tipText: { ...Typography.bodyMd, fontSize: 12, color: Colors.onSurfaceVariant, flex: 1 },
  sectionLabel: {
    ...Typography.labelMd, fontSize: 11, color: Colors.onSurfaceVariant, opacity: 0.6,
    textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: Spacing.sm,
  },
  optionCard: {
    flexDirection: 'row', alignItems: 'center', padding: Spacing.md,
    borderRadius: BorderRadius.default, borderWidth: 1.5, borderColor: Colors.outlineVariant,
    backgroundColor: 'rgba(18,33,49,0.3)', marginBottom: Spacing.sm,
  },
  optionCardActive: { borderColor: Colors.primary, backgroundColor: 'rgba(99,102,241,0.08)' },
  optionContent: { flex: 1 },
  optionLabel: { ...Typography.bodyMd, fontFamily: 'Inter-SemiBold', fontSize: 14, color: Colors.onSurface },
  optionDesc: { ...Typography.bodyMd, fontSize: 12, color: Colors.onSurfaceVariant, marginTop: 1 },
  navRow: { flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.xl },
  backBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: Spacing.md, height: 52, borderRadius: BorderRadius.default,
    borderWidth: 1.5, borderColor: Colors.outlineVariant,
    backgroundColor: 'rgba(39,54,71,0.25)',
  },
  backBtnText: { ...Typography.labelMd, fontSize: 14, color: Colors.onSurface },
  nextWrapper: { flex: 2 },
  nextBtn: {
    height: 52, borderRadius: BorderRadius.default, flexDirection: 'row',
    justifyContent: 'center', alignItems: 'center', gap: Spacing.sm,
    shadowColor: Colors.primaryContainer, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 10, elevation: 6,
  },
  nextBtnText: { ...Typography.headlineMd, fontSize: 15, color: '#fff' },
  footer: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    marginTop: Spacing.xl,
  },
  footerText: { ...Typography.bodyMd, fontSize: 14, color: Colors.onSurfaceVariant },
  footerLink: { ...Typography.labelMd, fontSize: 14, color: Colors.primary },
  // Success state
  successContainer: { flex: 1, justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: Spacing.containerMargin },
  successIcon: { marginBottom: Spacing.xl,
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5, shadowRadius: 30, elevation: 16 },
  successIconGrad: { width: 90, height: 90, borderRadius: 26,
    justifyContent: 'center', alignItems: 'center' },
  successTitle: { ...Typography.displayLg, fontSize: 28, color: Colors.onSurface,
    textAlign: 'center', marginBottom: Spacing.md },
  successBody: { ...Typography.bodyMd, fontSize: 15, color: Colors.onSurfaceVariant,
    textAlign: 'center', lineHeight: 22, marginBottom: Spacing.xxl },
  successBtn: { width: '100%' },
  successBtnGrad: { height: 52, borderRadius: BorderRadius.default, flexDirection: 'row',
    justifyContent: 'center', alignItems: 'center', gap: Spacing.sm },
  successBtnText: { ...Typography.headlineMd, fontSize: 16, color: '#fff' },
});
