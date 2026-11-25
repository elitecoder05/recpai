import { Text, View, type TextStyle, type ViewStyle } from 'react-native';

import { NutriColors } from '@/constants/nutri';
import { calorieRingSegments, formatNumber, type NutrientStat } from '@/data/dashboardMockData';
import { useAppFrame } from '@/hooks/use-app-frame';

import { FlameIcon } from './icons';
import { ProgressRing, type RingSegment } from './ProgressRing';

function buildSegments(progress: number): RingSegment[] {
  const coloredSpan = Math.min(0.95, Math.max(0.55, progress * 1.47)) * 360;
  const blue = coloredSpan * calorieRingSegments.blueShare;
  const green = coloredSpan * calorieRingSegments.greenShare;
  const purple = coloredSpan * calorieRingSegments.purpleShare;
  return [
    { colors: ['#8FA47F', '#B7C6AA'], startDeg: 0, sweepDeg: blue },
    { colors: ['#B9A58A', '#D3C3AC'], startDeg: blue, sweepDeg: green },
    { colors: ['#71816A', '#C6D0BA'], startDeg: blue + green, sweepDeg: purple },
  ];
}

export function CalorieProgressRing({ stat }: { stat: NutrientStat }) {
  const { scale } = useAppFrame();
  const size = 212 * scale;
  const strokeWidth = 14 * scale;
  const target = Math.max(1, stat.target || 1);
  const consumed = Math.max(0, stat.consumed || 0);
  const progress = Math.min(1.5, consumed / target);
  const isCalories = stat.key === 'calories';
  const segments = isCalories
    ? buildSegments(progress)
    : [{ colors: stat.ringColors, startDeg: 0, sweepDeg: Math.min(1, progress) * 360 }];

  return (
    <View style={styles.container}>
      <ProgressRing
        size={size}
        strokeWidth={strokeWidth}
        segments={segments}
        trackColor={NutriColors.track}
        lineCap={isCalories ? 'butt' : 'round'}>
        {isCalories ? (
          <>
            <FlameIcon size={44 * scale} />
            <Text style={value(scale)}>{formatNumber(stat.consumed)}</Text>
            <Text style={unit(scale)}>{stat.unit}</Text>
          </>
        ) : (
          <>
            <Text style={value(scale)}>{stat.consumed}</Text>
            <Text style={unit(scale)}>{stat.unit}</Text>
          </>
        )}
      </ProgressRing>
      <Text style={goal(scale)}>
        of {formatNumber(stat.target)} {stat.unit}
      </Text>
    </View>
  );
}

const styles = {
  container: {
    alignItems: 'center',
  } as ViewStyle,
};

function value(scale: number): TextStyle {
  return {
    color: '#F5F1E8',
    fontSize: 35 * scale,
    fontWeight: '700',
    lineHeight: 35 * scale,
    marginTop: 7 * scale,
  };
}

function unit(scale: number): TextStyle {
  return {
    color: '#ECEBE1',
    fontSize: 15 * scale,
    fontWeight: '500',
    lineHeight: 18 * scale,
  };
}

function goal(scale: number): TextStyle {
  return {
    color: '#EBE8DE',
    fontSize: 16 * scale,
    fontWeight: '500',
    marginTop: 14 * scale,
  };
}
