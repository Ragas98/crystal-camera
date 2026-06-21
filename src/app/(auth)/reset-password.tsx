import React, { useState } from 'react';
import {
  StyleSheet, Text, View, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../../store/useAuthStore';
import { Colors } from '../../../theme/colors';
import { Spacing, BorderRadius } from '../../../theme/spacing';
import { Typography } from '../../../theme/typography';

// Password strength calculator
function pwStrength(pw: string): number {
  if (!pw) return 0;
  let s = 0;
  if (pw.length >= 8)  s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw))         s++;
  if (/[0-9]/.test(pw))         s++;
  if (/[^a-zA-Z0-9]/.test(pw))  s++;
  return Math.min(s, 4);
}
const strengthLabels = ['', 'Weak', 'Fair', 'Good', 'Strong'];
const strengthColors = ['', '#F87171', '#FBBF24', '#34D399', '#6366F1'];

export default function ResetPasswordScreen() {
  const router = useRouter();
  const { resetPassword, signOut, isLoading } = useAuthStore();

  const [newPassword, setNewPassword]         = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew]                 = useState(false);
  const [showConfirm, setShowConfirm]         = useState(false);
  const [errors, setErrors]                   = useState<{ new?: string; confirm?: string; form?: string }>({});
  const [success, setSuccess]                 = useState(false);

  const strength = pwStrength(newPassword);

  const handleReset = async () => {
    const errs: typeof errors = {};
    if (!newPassword)          errs.new     = 'New password is required.';
    else if (newPassword.length < 8) errs.new = 'Minimum 8 characters.';
    if (!confirmPassword)      errs.confirm = 'Please confirm your password.';
    else if (newPassword !== confirmPassword) errs.confirm = 'Passwords do not match.';

    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});

    const error = await resetPassword(newPassword);
    if (error) {
      setErrors({ form: error });
    } else {
      setSuccess(true);
    }
  };

  // ── Success state ────────────────────────────────────────────────────────────
  if (success) {
    return (
      <View style={styles.container}>
        <LinearGradient colors={['#030B14', '#071A2E']} style={StyleSheet.absoluteFill} />
        <View style={styles.successContent}>
          <View style={styles.iconWrap}>
            <LinearGradient colors={['#10B981', '#059669']} style={styles.iconGrad}>
              <Ionicons name="shield-checkmark" size={40} color="#fff" />
            </LinearGradient>
          </View>
          <Text style={styles.successTitle}>Password Updated!</Text>
          <Text style={styles.successBody}>
            Your password has been reset successfully.{'\n'}
            You can now log in with your new password.
          </Text>
          <TouchableOpacity
            style={styles.loginBtn}
            onPress={async () => {
              await signOut();        // clear old tokens
              router.replace('/(auth)/login');
            }}
          >
            <LinearGradient
              colors={Colors.primaryGradient as [string, string]}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={styles.loginBtnGrad}
            >
              <Text style={styles.loginBtnText}>Go to Login</Text>
              <Ionicons name="arrow-forward" size={18} color="#fff" />
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ── Reset Form ───────────────────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <LinearGradient colors={['#030B14', '#071A2E']} style={StyleSheet.absoluteFill} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Icon */}
        <View style={styles.iconWrap}>
          <LinearGradient
            colors={Colors.primaryGradient as [string, string]}
            style={styles.iconGrad}
          >
            <Ionicons name="key-outline" size={38} color="#fff" />
          </LinearGradient>
        </View>

        <Text style={styles.title}>Reset Password</Text>
        <Text style={styles.subtitle}>Choose a strong new password for your account.</Text>

        {/* Form Error */}
        {errors.form && (
          <View style={styles.errorBanner}>
            <Ionicons name="warning-outline" size={16} color="#FCA5A5" />
            <Text style={styles.errorBannerText}>{errors.form}</Text>
          </View>
        )}

        {/* New Password */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>New Password</Text>
          <View style={[styles.inputRow, !!errors.new && styles.inputError]}>
            <Ionicons name="lock-closed-outline" size={18} color={Colors.onSurfaceVariant} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              value={newPassword}
              onChangeText={(v) => { setNewPassword(v); setErrors(e => ({ ...e, new: undefined })); }}
              placeholder="Min. 8 characters"
              placeholderTextColor="rgba(212,228,250,0.25)"
              secureTextEntry={!showNew}
              autoCapitalize="none"
            />
            <TouchableOpacity onPress={() => setShowNew(p => !p)} style={styles.eyeBtn}>
              <Ionicons name={showNew ? 'eye-off-outline' : 'eye-outline'} size={18} color={Colors.onSurfaceVariant} />
            </TouchableOpacity>
          </View>

          {errors.new && (
            <View style={styles.fieldError}>
              <Ionicons name="alert-circle" size={12} color="#F87171" />
              <Text style={styles.fieldErrorText}>{errors.new}</Text>
            </View>
          )}

          {/* Strength meter */}
          {newPassword.length > 0 && (
            <View style={styles.strengthMeter}>
              <View style={styles.strengthBars}>
                {[1,2,3,4].map(i => (
                  <View key={i} style={[styles.strengthBar,
                    { backgroundColor: i <= strength ? strengthColors[strength] : Colors.surfaceContainerHighest }]}
                  />
                ))}
              </View>
              <Text style={[styles.strengthLabel, { color: strengthColors[strength] }]}>
                {strengthLabels[strength]}
              </Text>
            </View>
          )}
        </View>

        {/* Confirm Password */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Confirm Password</Text>
          <View style={[styles.inputRow, !!errors.confirm && styles.inputError]}>
            <Ionicons name="lock-closed-outline" size={18} color={Colors.onSurfaceVariant} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              value={confirmPassword}
              onChangeText={(v) => { setConfirmPassword(v); setErrors(e => ({ ...e, confirm: undefined })); }}
              placeholder="Repeat new password"
              placeholderTextColor="rgba(212,228,250,0.25)"
              secureTextEntry={!showConfirm}
              autoCapitalize="none"
            />
            <TouchableOpacity onPress={() => setShowConfirm(p => !p)} style={styles.eyeBtn}>
              <Ionicons name={showConfirm ? 'eye-off-outline' : 'eye-outline'} size={18} color={Colors.onSurfaceVariant} />
            </TouchableOpacity>
          </View>
          {errors.confirm && (
            <View style={styles.fieldError}>
              <Ionicons name="alert-circle" size={12} color="#F87171" />
              <Text style={styles.fieldErrorText}>{errors.confirm}</Text>
            </View>
          )}
          {/* Match indicator */}
          {confirmPassword.length > 0 && !errors.confirm && (
            <View style={styles.fieldError}>
              <Ionicons
                name={newPassword === confirmPassword ? 'checkmark-circle' : 'close-circle'}
                size={12}
                color={newPassword === confirmPassword ? '#34D399' : '#F87171'}
              />
              <Text style={{ ...Typography.bodyMd, fontSize: 11,
                color: newPassword === confirmPassword ? '#34D399' : '#F87171' }}>
                {newPassword === confirmPassword ? 'Passwords match' : 'Passwords do not match'}
              </Text>
            </View>
          )}
        </View>

        {/* Password Requirements */}
        <View style={styles.requirementsBox}>
          <Text style={styles.reqTitle}>Password Requirements</Text>
          {[
            { label: 'At least 8 characters', met: newPassword.length >= 8 },
            { label: 'One uppercase letter',   met: /[A-Z]/.test(newPassword) },
            { label: 'One number',             met: /[0-9]/.test(newPassword) },
            { label: 'One special character',  met: /[^a-zA-Z0-9]/.test(newPassword) },
          ].map((req, i) => (
            <View key={i} style={styles.reqRow}>
              <Ionicons
                name={req.met ? 'checkmark-circle' : 'ellipse-outline'}
                size={14}
                color={req.met ? '#34D399' : Colors.outlineVariant}
              />
              <Text style={[styles.reqText, req.met && styles.reqTextMet]}>
                {req.label}
              </Text>
            </View>
          ))}
        </View>

        {/* Submit */}
        <TouchableOpacity
          style={styles.submitWrapper}
          activeOpacity={0.85}
          onPress={handleReset}
          disabled={isLoading}
        >
          <LinearGradient
            colors={Colors.primaryGradient as [string, string]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={styles.submitBtn}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Text style={styles.submitText}>Update Password</Text>
                <Ionicons name="shield-checkmark" size={18} color="#fff" />
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#030B14' },
  scroll: {
    flexGrow: 1, paddingHorizontal: Spacing.containerMargin,
    paddingTop: Platform.OS === 'ios' ? 100 : 80, paddingBottom: 40,
  },
  iconWrap: {
    alignSelf: 'center', marginBottom: Spacing.xl,
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5, shadowRadius: 24, elevation: 12,
  },
  iconGrad: { width: 80, height: 80, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  title: { ...Typography.headlineMd, fontSize: 26, color: Colors.onSurface, marginBottom: 8 },
  subtitle: { ...Typography.bodyMd, fontSize: 14, color: Colors.onSurfaceVariant, lineHeight: 22, marginBottom: Spacing.xl },
  errorBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(248,113,113,0.08)', borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.2)', borderRadius: BorderRadius.default,
    paddingVertical: 10, paddingHorizontal: 12, marginBottom: Spacing.md,
  },
  errorBannerText: { ...Typography.bodyMd, fontSize: 13, color: '#FCA5A5', flex: 1 },
  inputGroup: { marginBottom: Spacing.md },
  label: { ...Typography.labelMd, fontSize: 11, color: Colors.onSurfaceVariant,
    textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6, marginLeft: 2 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center', height: 52,
    borderRadius: BorderRadius.default, backgroundColor: 'rgba(18,33,49,0.5)',
    borderWidth: 1.5, borderColor: Colors.outlineVariant,
  },
  inputError: { borderColor: '#F87171' },
  inputIcon: { marginLeft: Spacing.md, marginRight: Spacing.sm },
  input: { flex: 1, color: Colors.onSurface, ...Typography.bodyMd, fontSize: 15 },
  eyeBtn: { paddingHorizontal: Spacing.md },
  fieldError: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4, marginLeft: 2 },
  fieldErrorText: { ...Typography.bodyMd, fontSize: 11, color: '#F87171' },
  strengthMeter: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  strengthBars: { flexDirection: 'row', gap: 4, flex: 1 },
  strengthBar: { flex: 1, height: 3, borderRadius: 2 },
  strengthLabel: { ...Typography.labelMd, fontSize: 11, minWidth: 45, textAlign: 'right' },
  requirementsBox: {
    backgroundColor: Colors.glassBackground, borderWidth: 1, borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.default, padding: Spacing.md, marginBottom: Spacing.xl, gap: 8,
  },
  reqTitle: { ...Typography.labelMd, fontSize: 11, color: Colors.onSurfaceVariant,
    textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4 },
  reqRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reqText: { ...Typography.bodyMd, fontSize: 13, color: Colors.outlineVariant },
  reqTextMet: { color: Colors.onSurface },
  submitWrapper: { marginBottom: Spacing.lg },
  submitBtn: {
    height: 52, borderRadius: BorderRadius.default, flexDirection: 'row',
    justifyContent: 'center', alignItems: 'center', gap: 8,
    shadowColor: Colors.primaryContainer, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 10, elevation: 6,
  },
  submitText: { ...Typography.headlineMd, fontSize: 16, color: '#fff' },
  // Success
  successContent: { flex: 1, justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: Spacing.containerMargin },
  successTitle: { ...Typography.headlineMd, fontSize: 26, color: Colors.onSurface,
    textAlign: 'center', marginBottom: 12 },
  successBody: { ...Typography.bodyMd, fontSize: 14, color: Colors.onSurfaceVariant,
    textAlign: 'center', lineHeight: 22, marginBottom: Spacing.xxl },
  loginBtn: { width: '100%' },
  loginBtnGrad: { height: 52, borderRadius: BorderRadius.default, flexDirection: 'row',
    justifyContent: 'center', alignItems: 'center', gap: 8 },
  loginBtnText: { ...Typography.headlineMd, fontSize: 16, color: '#fff' },
});
