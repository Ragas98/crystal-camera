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

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { forgotPassword, isLoading } = useAuthStore();

  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [focused, setFocused] = useState(false);

  const handleSubmit = async () => {
    if (!email.trim()) { setError('Please enter your email address.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Enter a valid email address.');
      return;
    }

    setError(null);
    const err = await forgotPassword(email);

    if (err) {
      setError(err);
    } else {
      setSent(true);
    }
  };

  // ── Sent confirmation view ───────────────────────────────────────────────────
  if (sent) {
    return (
      <View style={styles.container}>
        <LinearGradient colors={['#030B14', '#071A2E']} style={StyleSheet.absoluteFill} />

        {/* Back Button */}
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={Colors.onSurface} />
        </TouchableOpacity>

        <View style={styles.sentContent}>
          {/* Envelope icon */}
          <View style={styles.iconWrap}>
            <LinearGradient
              colors={Colors.primaryGradient as [string, string]}
              style={styles.iconGrad}
            >
              <Ionicons name="mail-open-outline" size={40} color="#fff" />
            </LinearGradient>
          </View>

          <Text style={styles.sentTitle}>Check Your Inbox</Text>
          <Text style={styles.sentBody}>
            We{"'"}ve sent a password reset link to{'\n'}
            <Text style={styles.emailHighlight}>{email}</Text>
          </Text>

          <View style={styles.instructionBox}>
            {[
              'Open the reset email',
              'Tap the "Reset Password" button',
              'Create a new strong password',
            ].map((step, i) => (
              <View key={i} style={styles.instructionRow}>
                <View style={styles.stepBubble}>
                  <Text style={styles.stepBubbleNum}>{i + 1}</Text>
                </View>
                <Text style={styles.instructionText}>{step}</Text>
              </View>
            ))}
          </View>

          <Text style={styles.spamNote}>
            Didn{"'"}t receive it? Check your spam folder or{' '}
            <Text
              style={styles.resendLink}
              onPress={() => { setSent(false); setEmail(''); }}
            >
              try again
            </Text>
            .
          </Text>

          <TouchableOpacity
            style={styles.returnBtn}
            onPress={() => router.replace('/(auth)/login')}
          >
            <Text style={styles.returnBtnText}>Return to Login</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ── Input form ───────────────────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <LinearGradient colors={['#030B14', '#071A2E']} style={StyleSheet.absoluteFill} />

      {/* Back Button */}
      <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={22} color={Colors.onSurface} />
      </TouchableOpacity>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header Icon */}
        <View style={styles.iconWrap}>
          <LinearGradient
            colors={Colors.primaryGradient as [string, string]}
            style={styles.iconGrad}
          >
            <Ionicons name="lock-open-outline" size={36} color="#fff" />
          </LinearGradient>
        </View>

        <Text style={styles.title}>Forgot Password?</Text>
        <Text style={styles.subtitle}>
          Enter your registered email and we{"'"}ll send you a secure reset link.
        </Text>

        {/* Error Banner */}
        {error && (
          <View style={styles.errorBanner}>
            <Ionicons name="warning-outline" size={16} color="#FCA5A5" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Email Input */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Email Address</Text>
          <View style={[styles.inputRow, focused && styles.inputFocused, !!error && styles.inputError]}>
            <Ionicons name="mail-outline" size={18} color={Colors.onSurfaceVariant} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={(v) => { setEmail(v); setError(null); }}
              placeholder="athlete@fittrack.pro"
              placeholderTextColor="rgba(212,228,250,0.25)"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
            />
          </View>
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          style={styles.submitWrapper}
          activeOpacity={0.85}
          onPress={handleSubmit}
          disabled={isLoading}
        >
          <LinearGradient
            colors={Colors.primaryGradient as [string, string]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.submitBtn}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Text style={styles.submitText}>Send Reset Link</Text>
                <Ionicons name="send" size={16} color="#fff" />
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Remembered it? </Text>
          <TouchableOpacity onPress={() => router.replace('/(auth)/login')}>
            <Text style={styles.footerLink}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#030B14' },
  backBtn: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 56 : 36,
    left: Spacing.containerMargin,
    zIndex: 10,
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: Colors.surfaceContainerHigh,
    justifyContent: 'center', alignItems: 'center',
  },
  scroll: {
    flexGrow: 1, paddingHorizontal: Spacing.containerMargin,
    paddingTop: Platform.OS === 'ios' ? 130 : 110, paddingBottom: 40,
  },
  iconWrap: {
    alignSelf: 'center', marginBottom: Spacing.xl,
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5, shadowRadius: 24, elevation: 12,
  },
  iconGrad: { width: 80, height: 80, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  title: { ...Typography.headlineMd, fontSize: 28, color: Colors.onSurface, marginBottom: 8 },
  subtitle: { ...Typography.bodyMd, fontSize: 14, color: Colors.onSurfaceVariant,
    lineHeight: 22, marginBottom: Spacing.xl },
  errorBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(248,113,113,0.08)', borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.2)', borderRadius: BorderRadius.default,
    paddingVertical: 10, paddingHorizontal: 12, marginBottom: Spacing.md,
  },
  errorText: { ...Typography.bodyMd, fontSize: 13, color: '#FCA5A5', flex: 1 },
  inputGroup: { marginBottom: Spacing.lg },
  inputLabel: { ...Typography.labelMd, fontSize: 11, color: Colors.onSurfaceVariant,
    textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6, marginLeft: 2 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center', height: 52,
    borderRadius: BorderRadius.default, backgroundColor: 'rgba(18,33,49,0.5)',
    borderWidth: 1.5, borderColor: Colors.outlineVariant,
  },
  inputFocused: { borderColor: Colors.primary, backgroundColor: 'rgba(18,33,49,0.7)' },
  inputError: { borderColor: '#F87171' },
  inputIcon: { marginLeft: Spacing.md, marginRight: Spacing.sm },
  input: { flex: 1, color: Colors.onSurface, ...Typography.bodyMd, fontSize: 15,
    paddingRight: Spacing.md },
  submitWrapper: { marginBottom: Spacing.lg },
  submitBtn: {
    height: 52, borderRadius: BorderRadius.default, flexDirection: 'row',
    justifyContent: 'center', alignItems: 'center', gap: 8,
    shadowColor: Colors.primaryContainer, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 10, elevation: 6,
  },
  submitText: { ...Typography.headlineMd, fontSize: 16, color: '#fff' },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: Spacing.md },
  footerText: { ...Typography.bodyMd, fontSize: 14, color: Colors.onSurfaceVariant },
  footerLink: { ...Typography.labelMd, fontSize: 14, color: Colors.primary },
  // Sent state
  sentContent: { flex: 1, justifyContent: 'center', paddingHorizontal: Spacing.containerMargin,
    paddingBottom: 40 },
  sentTitle: { ...Typography.headlineMd, fontSize: 26, color: Colors.onSurface,
    marginBottom: 12, textAlign: 'center' },
  sentBody: { ...Typography.bodyMd, fontSize: 14, color: Colors.onSurfaceVariant,
    textAlign: 'center', lineHeight: 22, marginBottom: Spacing.xl },
  emailHighlight: { color: Colors.primary, fontFamily: 'Inter-SemiBold' },
  instructionBox: {
    backgroundColor: Colors.glassBackground, borderWidth: 1, borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl, padding: Spacing.lg, gap: Spacing.md, marginBottom: Spacing.xl,
  },
  instructionRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  stepBubble: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.primaryContainer,
    justifyContent: 'center', alignItems: 'center',
  },
  stepBubbleNum: { ...Typography.labelMd, fontSize: 12, color: Colors.onPrimaryContainer },
  instructionText: { ...Typography.bodyMd, fontSize: 14, color: Colors.onSurface, flex: 1 },
  spamNote: { ...Typography.bodyMd, fontSize: 13, color: Colors.onSurfaceVariant,
    textAlign: 'center', marginBottom: Spacing.xl },
  resendLink: { color: Colors.primary },
  returnBtn: {
    height: 52, borderRadius: BorderRadius.default, borderWidth: 1.5,
    borderColor: Colors.outlineVariant, justifyContent: 'center', alignItems: 'center',
    backgroundColor: 'rgba(39,54,71,0.25)',
  },
  returnBtnText: { ...Typography.headlineMd, fontSize: 15, color: Colors.onSurface },
});
