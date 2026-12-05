/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#27221E',
    background: '#F0DFCA',
    backgroundElement: '#F7EBDD',
    backgroundSelected: '#F4E5D2',
    textSecondary: '#786B5E',
  },
  dark: {
    text: '#F0DFCA',
    background: '#27221E',
    backgroundElement: '#332C25',
    backgroundSelected: '#4A3D31',
    textSecondary: '#A18E7C',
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
 * App palette ("Warm Earth" RecpAI brand theme).
 * Brand colours: Warm Cream #F0DFCA, Soft Ivory #F7EBDD, Caramel Brown #C99B70,
 * Earth Brown #986B49, Sand Beige #DCC3A8, Charcoal #27221E.
 * `NutriColors` in constants/nutri.ts aliases these tokens so every screen
 * picks them up centrally.
 */
export const theme = {
  palette: {
    bg: '#F0DFCA',
    navy: '#E8D3B9',
    card: '#F7EBDD',
    input: '#F4E5D2',
    borderPrimary: '#C99B70',
    borderMuted: '#DCC3A8',
    divider: '#E3D2B9',
    primary: '#C99B70',
    primaryDeep: '#986B49',
    blue: '#C49B69',
    teal: '#A58E78',
    green: '#788B68',
    amber: '#C68C55',
    protein: '#9B7759',
    error: '#B76F60',
    text: '#27221E',
    textDim: '#786B5E',
    textFaint: '#A18E7C',
    track: '#E4D2B8',
  },
  gradients: {
    primary: ['#D6B28C', '#986B49'],
    banner: ['#986B49', '#C99B70'],
    ring: ['#C99B70', '#D6B28C'],
    success: ['#788B68', '#5E7350'],
  },
} as const;

export type AppTheme = typeof theme;
