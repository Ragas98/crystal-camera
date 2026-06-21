import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Animated,
  Linking,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../../store/useAuthStore';
import { Colors } from '../../../theme/colors';
import { Spacing, BorderRadius } from '../../../theme/spacing';
import { Typography } from '../../../theme/typography';

// ─── Field validator ──────────────────────────────────────────────────────────
function validateEmail(email: string): string | null {
  if (!email.trim()) return 'Email is required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Enter a valid email address.';
  return null;
}
function validatePassword(pw: string): string | null {
  if (!pw) return 'Password is required.';
  if (pw.length < 8) return 'Password must be at least 8 characters.';
  return null;
}

// ─── Input component ──────────────────────────────────────────────────────────
interface InputProps {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'email-address';
  error?: string | null;
  rightElement?: React.ReactNode;
  autoCapitalize?: 'none' | 'sentences';
}

function AuthInput({
  label, value, onChangeText, placeholder, secureTextEntry,
  keyboardType = 'default', error, rightElement, autoCapitalize = 'none',
}: InputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={inputStyles.wrapper}>
      <Text style={inputStyles.label}>{label}</Text>
      <View style={[
        inputStyles.inputRow,
        focused && inputStyles.focused,
        !!error && inputStyles.errored,
      ]}>
        <TextInput
          style={inputStyles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="rgba(212,228,250,0.25)"
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {rightElement}
      </View>
      {!!error && (
        <View style={inputStyles.errorRow}>
          <Ionicons name="alert-circle" size={12} color="#F87171" />
          <Text style={inputStyles.errorText}>{error}</Text>
        </View>
      )}
    </View>
  );
}

const inputStyles = StyleSheet.create({
  wrapper: { marginBottom: Spacing.md },
  label: {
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
  input: {
    flex: 1,
    color: Colors.onSurface,
    ...Typography.bodyMd,
    fontSize: 15,
  },
  focused: {
    borderColor: Colors.primary,
    backgroundColor: 'rgba(18,33,49,0.7)',
  },
  errored: {
    borderColor: '#F87171',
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
    color: '#F87171',
  },
});

// ─── Login Screen ─────────────────────────────────────────────────────────────

export default function LoginScreen() {
  const router = useRouter();
  const { login, loginWithGoogle, isLoading } = useAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});

  // Subtle shake animation for form errors
  const [shakeAnim] = useState(() => new Animated.Value(0));

  const shakeForm = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 8,  duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -8, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 6,  duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -6, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0,  duration: 60, useNativeDriver: true }),
    ]).start();
  };

  // ── Email Login ─────────────────────────────────────────────────────────────
  const handleLogin = async () => {
    const emailErr    = validateEmail(email);
    const passwordErr = validatePassword(password);

    if (emailErr || passwordErr) {
      setErrors({ email: emailErr ?? undefined, password: passwordErr ?? undefined });
      shakeForm();
      return;
    }

    setErrors({});
    const error = await login(email, password);

    if (error) {
      setErrors({ form: error });
      shakeForm();
    }
    // On success, root _layout handles navigation via auth state change
  };

  // ── Google OAuth ────────────────────────────────────────────────────────────
  const handleGoogleLogin = async () => {
    const { url, error } = await loginWithGoogle();

    if (error) {
      setErrors({ form: error });
      return;
    }

    if (url) {
      // Open OAuth URL in system browser; deep-link callback handled in _layout
      await Linking.openURL(url);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      {/* Background */}
      <LinearGradient
        colors={['#030B14', '#071A2E']}
        style={StyleSheet.absoluteFill}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Live Status Badge */}
        <View style={styles.liveBadge}>
          <View style={styles.liveDot} />
          <Text style={styles.liveText}>982 Athletes Online</Text>
        </View>

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoBox}>
            <LinearGradient
              colors={Colors.primaryGradient as [string, string]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.logoGrad}
            >
              <Text style={styles.logoEmoji}>⚡</Text>
            </LinearGradient>
          </View>
          <Text style={styles.brandTitle}>FitTrack Pro</Text>
          <Text style={styles.brandSub}>Precision Performance</Text>
        </View>

        {/* Card */}
        <Animated.View style={[styles.card, { transform: [{ translateX: shakeAnim }] }]}>
          <Text style={styles.cardTitle}>Welcome Back</Text>
          <Text style={styles.cardSub}>Sign in to your athlete account</Text>

          {/* Form Error Banner */}
          {errors.form && (
            <View style={styles.errorBanner}>
              <Ionicons name="warning-outline" size={16} color="#FCA5A5" />
              <Text style={styles.errorBannerText}>{errors.form}</Text>
            </View>
          )}

          <AuthInput
            label="Email Address"
            value={email}
            onChangeText={setEmail}
            placeholder="athlete@fittrack.pro"
            keyboardType="email-address"
            error={errors.email}
          />

          <AuthInput
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            secureTextEntry={!showPassword}
            error={errors.password}
            rightElement={
              <TouchableOpacity onPress={() => setShowPassword(p => !p)}>
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color={Colors.onSurfaceVariant}
                />
              </TouchableOpacity>
            }
          />

          {/* Forgot Password Link */}
          <TouchableOpacity
            style={styles.forgotLink}
            onPress={() => router.push('/(auth)/forgot-password')}
          >
            <Text style={styles.forgotText}>Forgot Password?</Text>
          </TouchableOpacity>

          {/* Sign In Button */}
          <TouchableOpacity
            style={styles.btnWrapper}
            activeOpacity={0.85}
            onPress={handleLogin}
            disabled={isLoading}
          >
            <LinearGradient
              colors={Colors.primaryGradient as [string, string]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.primaryBtn}
            >
              {isLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Text style={styles.primaryBtnText}>Access Dashboard</Text>
                  <Ionicons name="arrow-forward" size={18} color="#fff" />
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>

          {/* Divider */}
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OR CONTINUE WITH</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Social Buttons */}
          <View style={styles.socialRow}>
            <TouchableOpacity
              style={styles.socialBtn}
              onPress={handleGoogleLogin}
              disabled={isLoading}
            >
              {/* Google "G" icon */}
              <View style={styles.googleIcon}>
                <Text style={styles.googleG}>G</Text>
              </View>
              <Text style={styles.socialBtnText}>Google</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.socialBtn}
              onPress={() => {/* Apple Sign-In via expo-apple-authentication */}}
            >
              <Ionicons name="logo-apple" size={20} color={Colors.onSurface} />
              <Text style={styles.socialBtnText}>Apple</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>New to FitTrack? </Text>
          <Link href="/(auth)/register" asChild>
            <TouchableOpacity>
              <Text style={styles.footerLink}>Start Your Journey →</Text>
            </TouchableOpacity>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#030B14' },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: Spacing.containerMargin,
    paddingTop: 60,
    paddingBottom: 40,
    justifyContent: 'center',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: 'rgba(74,225,118,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(74,225,118,0.15)',
    paddingVertical: 5,
    paddingHorizontal: 14,
    borderRadius: BorderRadius.full,
    marginBottom: Spacing.lg,
    gap: 6,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.secondary,
  },
  liveText: {
    ...Typography.labelMd,
    fontSize: 12,
    color: Colors.secondary,
    letterSpacing: 0.4,
  },
  header: { alignItems: 'center', marginBottom: Spacing.xl },
  logoBox: {
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 12,
    marginBottom: Spacing.md,
  },
  logoGrad: {
    width: 64,
    height: 64,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoEmoji: { fontSize: 32 },
  brandTitle: {
    ...Typography.displayLg,
    fontSize: 34,
    color: Colors.onSurface,
    textAlign: 'center',
  },
  brandSub: {
    ...Typography.labelMd,
    color: Colors.onSurfaceVariant,
    opacity: 0.7,
    marginTop: 4,
    letterSpacing: 1,
  },
  card: {
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 10,
  },
  cardTitle: {
    ...Typography.headlineMd,
    fontSize: 22,
    color: Colors.onSurface,
    marginBottom: 4,
  },
  cardSub: {
    ...Typography.bodyMd,
    fontSize: 13,
    color: Colors.onSurfaceVariant,
    marginBottom: Spacing.lg,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(248,113,113,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.2)',
    borderRadius: BorderRadius.default,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: Spacing.md,
  },
  errorBannerText: {
    ...Typography.bodyMd,
    fontSize: 13,
    color: '#FCA5A5',
    flex: 1,
  },
  forgotLink: { alignSelf: 'flex-end', marginBottom: Spacing.lg, marginTop: -Spacing.xs },
  forgotText: { ...Typography.labelMd, fontSize: 12, color: Colors.primary },
  btnWrapper: { marginBottom: Spacing.lg },
  primaryBtn: {
    height: 52,
    borderRadius: BorderRadius.default,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.sm,
    shadowColor: Colors.primaryContainer,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  primaryBtnText: { ...Typography.headlineMd, fontSize: 16, color: '#fff' },
  divider: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.md },
  dividerLine: { flex: 1, height: 1, backgroundColor: Colors.outlineVariant, opacity: 0.25 },
  dividerText: {
    ...Typography.labelMd,
    fontSize: 10,
    color: Colors.onSurfaceVariant,
    opacity: 0.5,
    marginHorizontal: Spacing.md,
  },
  socialRow: { flexDirection: 'row', gap: Spacing.md },
  socialBtn: {
    flex: 1,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: BorderRadius.default,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    backgroundColor: 'rgba(39,54,71,0.25)',
  },
  googleIcon: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  googleG: { fontSize: 11, fontWeight: '700', color: '#4285F4' },
  socialBtnText: { ...Typography.labelMd, fontSize: 13, color: Colors.onSurface },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Spacing.xl,
  },
  footerText: { ...Typography.bodyMd, fontSize: 14, color: Colors.onSurfaceVariant },
  footerLink: { ...Typography.labelMd, fontSize: 14, color: Colors.primary },
});
