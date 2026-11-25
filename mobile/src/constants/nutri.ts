import { theme } from '@/constants/theme';

/**
 * Legacy alias kept so existing call sites keep working. Values come from the
 * central app theme in constants/theme.ts.
 *
 * Key names are historical: `purple` is the primary olive accent and `violet`
 * its deep gradient partner in the current theme.
 */
export const NutriColors = {
  bg: theme.palette.bg,
  navy: theme.palette.navy,
  card: theme.palette.card,
  input: theme.palette.input,
  borderBlue: theme.palette.borderPrimary,
  borderMuted: theme.palette.borderMuted,
  divider: theme.palette.divider,
  purple: theme.palette.primary,
  violet: theme.palette.primaryDeep,
  blue: theme.palette.blue,
  teal: theme.palette.teal,
  green: theme.palette.green,
  amber: theme.palette.amber,
  text: theme.palette.text,
  textDim: theme.palette.textDim,
  textFaint: theme.palette.textFaint,
  track: theme.palette.track,
} as const;

export const REFERENCE_WIDTH = 512;
export const REFERENCE_HEIGHT = 1080;
