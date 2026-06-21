import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '../../../theme/colors';
import { Typography } from '../../../theme/typography';
import { useAuthStore } from '../../../store/useAuthStore';

const { width } = Dimensions.get('window');

export default function SplashScreen() {
  const router = useRouter();
  const { isInitialized, isAuthenticated } = useAuthStore();

  // ── Animation values ──────────────────────────────────────────────────────
  const [logoScale]    = useState(() => new Animated.Value(0));
  const [logoOpacity]  = useState(() => new Animated.Value(0));
  const [glowOpacity]  = useState(() => new Animated.Value(0));
  const [glowScale]    = useState(() => new Animated.Value(0.6));
  const [titleOpacity] = useState(() => new Animated.Value(0));
  const [titleY]       = useState(() => new Animated.Value(20));
  const [taglineOp]    = useState(() => new Animated.Value(0));
  const [barWidth]     = useState(() => new Animated.Value(0));
  const [ringRotate]   = useState(() => new Animated.Value(0));

  // Ring rotation — continuous spin for the outer decorative ring
  useEffect(() => {
    Animated.loop(
      Animated.timing(ringRotate, {
        toValue: 1,
        duration: 6000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    ).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Entry sequence ────────────────────────────────────────────────────────
  useEffect(() => {
    Animated.sequence([
      // 1. Glow burst
      Animated.parallel([
        Animated.timing(glowOpacity, {
          toValue: 0.6,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.spring(glowScale, {
          toValue: 1.4,
          speed: 4,
          bounciness: 12,
          useNativeDriver: true,
        }),
      ]),

      // 2. Logo pop-in
      Animated.parallel([
        Animated.spring(logoScale, {
          toValue: 1,
          speed: 6,
          bounciness: 14,
          useNativeDriver: true,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 350,
          useNativeDriver: true,
        }),
      ]),

      // 3. Title slide up
      Animated.parallel([
        Animated.timing(titleOpacity, {
          toValue: 1,
          duration: 400,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(titleY, {
          toValue: 0,
          duration: 400,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),

      // 4. Tagline fade
      Animated.timing(taglineOp, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),

      // 5. Loading bar sweep
      Animated.timing(barWidth, {
        toValue: 1,
        duration: 1200,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: false, // width is not GPU-composited
      }),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Navigate when auth initialized AND animation complete ────────────────
  useEffect(() => {
    if (!isInitialized) return;

    const timer = setTimeout(() => {
      if (isAuthenticated) {
        router.replace('/(tabs)');
      } else {
        router.replace('/(auth)/login');
      }
    }, 2800); // wait for full animation sequence

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInitialized, isAuthenticated]);

  const spin = ringRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const barWidthInterpolated = barWidth.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.container}>
      {/* Background gradient */}
      <LinearGradient
        colors={['#030B14', '#071A2E', '#0A2540']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Ambient glow blobs */}
      <Animated.View
        style={[
          styles.glowBlob,
          styles.glowBlobTop,
          { opacity: glowOpacity, transform: [{ scale: glowScale }] },
        ]}
      />
      <Animated.View
        style={[
          styles.glowBlob,
          styles.glowBlobBottom,
          { opacity: glowOpacity, transform: [{ scale: glowScale }] },
        ]}
      />

      {/* Decorative spinning ring */}
      <Animated.View
        style={[
          styles.spinRing,
          { transform: [{ rotate: spin }] },
        ]}
      />

      {/* Logo block */}
      <View style={styles.logoSection}>
        <Animated.View
          style={[
            styles.logoWrapper,
            {
              opacity: logoOpacity,
              transform: [{ scale: logoScale }],
            },
          ]}
        >
          <LinearGradient
            colors={Colors.primaryGradient as unknown as [string, string, ...string[]]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.logoGradient}
          >
            <Text style={styles.logoEmoji}>⚡</Text>
          </LinearGradient>
        </Animated.View>

        {/* Brand name */}
        <Animated.Text
          style={[
            styles.brandTitle,
            { opacity: titleOpacity, transform: [{ translateY: titleY }] },
          ]}
        >
          FitTrack Pro
        </Animated.Text>

        {/* Tagline */}
        <Animated.Text style={[styles.tagline, { opacity: taglineOp }]}>
          Precision Performance. Tracked.
        </Animated.Text>
      </View>

      {/* Bottom section */}
      <View style={styles.bottomSection}>
        {/* Loading bar */}
        <View style={styles.loadingBarTrack}>
          <Animated.View
            style={[styles.loadingBarFill, { width: barWidthInterpolated }]}
          >
            <LinearGradient
              colors={Colors.primaryGradient as unknown as [string, string, ...string[]]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
        </View>

        <Text style={styles.versionText}>Version 2.4.0</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#030B14',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowBlob: {
    position: 'absolute',
    borderRadius: 300,
  },
  glowBlobTop: {
    width: width * 0.8,
    height: width * 0.8,
    top: -width * 0.25,
    left: width * 0.1,
    backgroundColor: `${Colors.primary}18`,
  },
  glowBlobBottom: {
    width: width * 0.6,
    height: width * 0.6,
    bottom: -width * 0.15,
    right: -width * 0.1,
    backgroundColor: `${Colors.secondary}10`,
  },
  spinRing: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 1,
    borderColor: `${Colors.primary}18`,
    borderStyle: 'dashed',
  },
  logoSection: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  logoWrapper: {
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 30,
    elevation: 20,
    marginBottom: 28,
  },
  logoGradient: {
    width: 100,
    height: 100,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoEmoji: {
    fontSize: 52,
  },
  brandTitle: {
    ...Typography.displayLg,
    fontSize: 40,
    lineHeight: 48,
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  tagline: {
    ...Typography.labelMd,
    fontSize: 14,
    color: Colors.onSurfaceVariant,
    opacity: 0.7,
    marginTop: 10,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  bottomSection: {
    width: '100%',
    paddingHorizontal: 40,
    paddingBottom: 48,
    alignItems: 'center',
  },
  loadingBarTrack: {
    width: '100%',
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 1,
    overflow: 'hidden',
    marginBottom: 20,
  },
  loadingBarFill: {
    height: '100%',
    borderRadius: 1,
    overflow: 'hidden',
  },
  versionText: {
    ...Typography.labelMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    opacity: 0.35,
    letterSpacing: 0.5,
  },
});
