import { Text, View, type TextStyle, type ViewStyle } from 'react-native';

import { NutriColors } from '@/constants/nutri';
import { useAppFrame } from '@/hooks/use-app-frame';
import { CheckIcon, StarIcon } from '@/components/icons';

export type WeekStreakDay = { day: string; dayNumber?: number; done: boolean; isToday: boolean };

const DEFAULT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

type WeekStreakRowProps = {
  week: WeekStreakDay[];
  /** `dark` is the streak hero look: letters above, date numbers on open days. */
  variant?: 'light' | 'dark';
};

/** Sunday → Saturday strip showing which days of this week were logged. */
export function WeekStreakRow({ week, variant = 'light' }: WeekStreakRowProps) {
  const { scale } = useAppFrame();
  const days: WeekStreakDay[] =
    week.length > 0
      ? week
      : DEFAULT_DAYS.map((day) => ({ day, done: false, isToday: false }));

  if (variant === 'dark') {
    return <DarkWeekStreakRow days={days} scale={scale} />;
  }

  return (
    <View style={row(scale)}>
      {days.map((entry, index) => (
        <View key={`${entry.day}-${index}`} style={item}>
          <View style={circle(entry, scale)}>
            {entry.done ? (
              <CheckIcon size={15 * scale} color="#F7EBDD" />
            ) : entry.isToday ? (
              <StarIcon size={13 * scale} color={NutriColors.primaryDeep} />
            ) : null}
          </View>
          <Text style={label(scale, entry.isToday)}>{entry.day}</Text>
        </View>
      ))}
    </View>
  );
}

function DarkWeekStreakRow({ days, scale }: { days: WeekStreakDay[]; scale: number }) {
  return (
    <View style={darkRow(scale)}>
      {days.map((entry, index) => (
        <View key={`${entry.day}-${index}`} style={darkItem}>
          <Text style={darkLetter(scale, entry.isToday)}>{entry.day.charAt(0)}</Text>
          <View style={darkCircle(entry, scale)}>
            {entry.done ? (
              <CheckIcon size={16 * scale} color={DARK.check} />
            ) : (
              <Text style={darkNumber(entry, scale)}>{entry.dayNumber ?? ''}</Text>
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

const DARK = {
  done: '#F08A3C',
  check: '#FFF6EA',
  idleBorder: '#4A3B31',
  todayBorder: '#F59E4C',
  idleText: '#9C8572',
  todayText: '#FFC48A',
  letter: '#8E7A69',
  todayLetter: '#F5B57A',
};

function row(scale: number): ViewStyle {
  return {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20 * scale,
    marginHorizontal: 26 * scale,
  };
}

const item: ViewStyle = {
  alignItems: 'center',
};

function circle(entry: WeekStreakDay, scale: number): ViewStyle {
  return {
    width: 34 * scale,
    height: 34 * scale,
    borderRadius: 17 * scale,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: entry.done ? '#788B68' : 'transparent',
    borderWidth: 1.5,
    borderColor: entry.done
      ? '#788B68'
      : entry.isToday
        ? NutriColors.primaryDeep
        : NutriColors.track,
  };
}

function label(scale: number, isToday: boolean): TextStyle {
  return {
    color: isToday ? NutriColors.primaryDeep : NutriColors.textFaint,
    fontSize: 11 * scale,
    fontWeight: isToday ? '700' : '400',
    marginTop: 6 * scale,
  };
}

function darkRow(scale: number): ViewStyle {
  return {
    alignSelf: 'stretch',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 22 * scale,
  };
}

const darkItem: ViewStyle = {
  flex: 1,
  alignItems: 'center',
};

function darkLetter(scale: number, isToday: boolean): TextStyle {
  return {
    color: isToday ? DARK.todayLetter : DARK.letter,
    fontSize: 12 * scale,
    fontWeight: isToday ? '700' : '500',
    marginBottom: 8 * scale,
  };
}

function darkCircle(entry: WeekStreakDay, scale: number): ViewStyle {
  return {
    width: 36 * scale,
    height: 36 * scale,
    borderRadius: 18 * scale,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: entry.done ? DARK.done : 'transparent',
    borderWidth: entry.done ? 0 : 1.5,
    borderColor: entry.isToday ? DARK.todayBorder : DARK.idleBorder,
  };
}

function darkNumber(entry: WeekStreakDay, scale: number): TextStyle {
  return {
    color: entry.isToday ? DARK.todayText : DARK.idleText,
    fontSize: 13 * scale,
    fontWeight: entry.isToday ? '700' : '500',
  };
}
