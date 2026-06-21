import { TextStyle } from 'react-native';

export const Typography = {
  displayLg: {
    fontFamily: 'Inter-ExtraBold',
    fontSize: 48,
    lineHeight: 56,
    letterSpacing: -0.96, // -0.02em
    fontWeight: '800',
  } as TextStyle,
  
  headlineLg: {
    fontFamily: 'Inter-Bold',
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: -0.32, // -0.01em
    fontWeight: '700',
  } as TextStyle,
  
  headlineLgMobile: {
    fontFamily: 'Inter-Bold',
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: -0.28, // -0.01em
    fontWeight: '700',
  } as TextStyle,
  
  headlineMd: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 24,
    lineHeight: 32,
    fontWeight: '600',
  } as TextStyle,
  
  bodyLg: {
    fontFamily: 'Inter-Regular',
    fontSize: 18,
    lineHeight: 28,
    fontWeight: '400',
  } as TextStyle,
  
  bodyMd: {
    fontFamily: 'Inter-Regular',
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '400',
  } as TextStyle,
  
  labelMd: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.7, // 0.05em
    fontWeight: '600',
  } as TextStyle,
  
  statsNum: {
    fontFamily: 'Inter-Bold',
    fontSize: 24,
    lineHeight: 24,
    letterSpacing: -0.48, // -0.02em
    fontWeight: '700',
  } as TextStyle,
};
