import { LinearGradient } from 'expo-linear-gradient';
import { Text, View, type TextStyle, type ViewStyle } from 'react-native';

import { useAppFrame } from '@/hooks/use-app-frame';
import { WeekStreakRow, type WeekStreakDay } from '@/components/dashboard/WeekStreakRow';
import { StreakFlame } from '@/components/streak/StreakFlame';

type StreakHeroProps = {
  current: number;
  week: WeekStreakDay[];
  todayDone: boolean;
};

/** Dark streak card: flame, day count and this week's log. */
export function StreakHero({ current, week, todayDone }: StreakHeroProps) {
  const { scale } = useAppFrame();
  const lit = current > 0;

  let footer = 'Log a meal today to keep the fire going';
  if (!lit) footer = 'Log a meal today to light your first flame';
  else if (todayDone) footer = "You're on fire!";

  return (
    <LinearGradient
      colors={['#2E231C', '#1A1411']}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={heroCard(scale)}>
      <View style={glow(scale, lit)}>
        <StreakFlame size={120 * scale} lit={lit} />
      </View>

      <Text style={count(scale, lit)}>{current}</Text>
      <Text style={countLabel(scale, lit)}>{current === 1 ? 'day streak' : 'days streak'}</Text>

      <WeekStreakRow week={week} variant="dark" />

      <View style={footerRow(scale)}>
        {lit ? <StreakFlame size={14 * scale} /> : null}
        <Text style={footerText(scale, lit)}>{footer}</Text>
      </View>
    </LinearGradient>
  );
}

const heroCard = (scale: number): ViewStyle => ({
  marginHorizontal: 26 * scale,
  marginTop: 22 * scale,
  paddingTop: 24 * scale,
  paddingBottom: 22 * scale,
  paddingHorizontal: 20 * scale,
  borderRadius: 28 * scale,
  alignItems: 'center',
});

const glow = (scale: number, lit: boolean): ViewStyle => ({
  width: 168 * scale,
  height: 168 * scale,
  borderRadius: 84 * scale,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: lit ? 'rgba(240, 138, 60, 0.13)' : 'rgba(255, 255, 255, 0.03)',
});

const count = (scale: number, lit: boolean): TextStyle => ({
  color: lit ? '#F7923F' : '#8E7A69',
  fontSize: 68 * scale,
  fontWeight: '800',
  lineHeight: 72 * scale,
  marginTop: 6 * scale,
});

const countLabel = (scale: number, lit: boolean): TextStyle => ({
  color: lit ? '#F5B57A' : '#8E7A69',
  fontSize: 17 * scale,
  fontWeight: '600',
});

const footerRow = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 8 * scale,
  marginTop: 20 * scale,
});

const footerText = (scale: number, lit: boolean): TextStyle => ({
  color: lit ? '#F7EBDD' : '#A89584',
  fontSize: 15 * scale,
  fontWeight: '700',
});
