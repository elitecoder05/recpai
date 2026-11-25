/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#202521',
    background: '#F5F1E8',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#E8E1D5',
    textSecondary: '#6B6F62',
  },
  dark: {
    text: '#F5F1E8',
    background: '#202521',
    backgroundElement: '#2C332D',
    backgroundSelected: '#39443A',
    textSecondary: '#A8B39E',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;

/**
 * App palette ("Soft Beige" RecpAI brand theme).
 * Brand colours: Warm Ivory #F5F1E8, Deep Charcoal #202521, Muted Olive #71816A,
 * Soft Sand #B9A58A, Pure White #FFFFFF.
 * `NutriColors` in constants/nutri.ts aliases these tokens so every screen
 * picks them up centrally.
 */
export const theme = {
  palette: {
    bg: '#202521',
    navy: '#1B1F1B',
    card: '#2C332D',
    input: '#39443A',
    borderPrimary: '#A8B99A',
    borderMuted: '#526052',
    divider: '#3A443A',
    primary: '#A8B99A',
    primaryDeep: '#71816A',
    blue: '#B9A58A',
    teal: '#8FA47F',
    green: '#9DBB98',
    amber: '#C9B393',
    text: '#F5F1E8',
    textDim: '#C2C8B9',
    textFaint: '#8E9889',
    track: '#39443A',
  },
  gradients: {
    primary: ['#A8B99A', '#71816A'],
    banner: ['#71816A', '#A8B99A'],
    ring: ['#71816A', '#C6D0BA'],
    success: ['#9DBB98', '#6E8A69'],
  },
} as const;

export type AppTheme = typeof theme;
