import React, { useEffect } from 'react';
import { Linking } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import * as SplashScreen from 'expo-splash-screen';
import { useAuthStore } from '../../store/useAuthStore';

// Keep the Expo-managed splash screen visible until fonts + auth initialize
SplashScreen.preventAutoHideAsync();

// ─── Deep Link URL Handler ────────────────────────────────────────────────────
function useDeepLinks() {
  const router = useRouter();
  const { handleOAuthCallback, isAuthenticated } = useAuthStore();

  const handleUrl = async (url: string) => {
    if (!url) return;

    const parsed = new URL(url);
    const path   = parsed.hostname + parsed.pathname; // e.g. "auth/callback"

    // ── OAuth / Google callback ──────────────────────────────────────────────
    if (path.includes('auth/callback') || path.includes('callback')) {
      const error = await handleOAuthCallback(url);
      if (!error) {
        router.replace('/(tabs)');
      } else {
        router.replace('/(auth)/login');
      }
      return;
    }

    // ── Password reset ───────────────────────────────────────────────────────
    // Supabase appends #access_token=... and type=recovery to the redirect URL
    if (
      path.includes('auth/reset-password') ||
      url.includes('type=recovery') ||
      url.includes('type=email_change')
    ) {
      // The token is already embedded; Supabase SDK picks it up automatically
      // via the storage adapter when the app opens. We just navigate.
      router.push('/(auth)/reset-password');
      return;
    }

    // ── Email confirmation ───────────────────────────────────────────────────
    if (path.includes('auth/confirm') || url.includes('type=signup')) {
      // Session is set by the SDK; navigate to tabs if authenticated
      if (isAuthenticated) {
        router.replace('/(tabs)');
      } else {
        router.replace('/(auth)/login');
      }
    }
  };

  useEffect(() => {
    // Handle URL that launched the app (cold start)
    Linking.getInitialURL().then((url) => {
      if (url) handleUrl(url);
    });

    // Handle URLs received while app is in foreground/background
    const subscription = Linking.addEventListener('url', ({ url }) => handleUrl(url));

    return () => subscription.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);
}

// ─── Auth Guard ──────────────────────────────────────────────────────────────
// Watches auth status and redirects when it changes.
function useAuthGuard() {
  const { isAuthenticated, isInitialized } = useAuthStore();
  const segments  = useSegments();
  const router    = useRouter();

  useEffect(() => {
    if (!isInitialized) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (isAuthenticated && inAuthGroup) {
      // Logged-in user trying to access auth screens → send to app
      router.replace('/(tabs)');
    } else if (!isAuthenticated && !inAuthGroup) {
      // Unauthenticated user trying to access protected screens → send to login
      router.replace('/(auth)/login');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, isInitialized, segments]);
}

// ─── Root Layout ─────────────────────────────────────────────────────────────
export default function RootLayout() {
  const { initializeAuth, isInitialized } = useAuthStore();

  const [fontsLoaded] = useFonts({
    'Inter-Regular':   Inter_400Regular,
    'Inter-Medium':    Inter_500Medium,
    'Inter-SemiBold':  Inter_600SemiBold,
    'Inter-Bold':      Inter_700Bold,
  });

  // Initialize auth session on first mount
  useEffect(() => {
    initializeAuth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hide native splash once fonts + auth are ready
  useEffect(() => {
    if (fontsLoaded && isInitialized) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, isInitialized]);

  // Wire deep link handler
  useDeepLinks();

  // Wire auth guard
  useAuthGuard();

  if (!fontsLoaded || !isInitialized) {
    return null; // Native splash is still visible
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="workout-session"
          options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="exercise-library"
          options={{ presentation: 'modal', animation: 'slide_from_right' }}
        />
        <Stack.Screen
          name="workout-history"
          options={{ presentation: 'card' }}
        />
        <Stack.Screen
          name="settings"
          options={{ presentation: 'card' }}
        />
      </Stack>
    </>
  );
}
