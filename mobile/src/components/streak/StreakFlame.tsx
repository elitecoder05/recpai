import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

const OUTER_FLAME =
  'M60 6C64 30 84 44 96 66C108 88 110 104 104 120C98 138 80 148 60 148C40 148 22 136 17 116C12 96 22 80 30 70C30 84 34 92 40 96C38 70 44 36 60 6Z';
const INNER_FLAME =
  'M60 74C66 90 84 100 84 118C84 132 74 140 62 140C50 140 40 132 40 118C40 106 50 98 54 90C56 98 58 102 62 104C60 94 58 84 60 74Z';

const LIT = {
  outerTop: '#FFB86B',
  outerBottom: '#EA6A2C',
  innerTop: '#FFF6DA',
  innerBottom: '#FFD58A',
};

const UNLIT = {
  outerTop: '#8C7A6B',
  outerBottom: '#5C4D42',
  innerTop: '#B9A796',
  innerBottom: '#8C7A6B',
};

type StreakFlameProps = {
  size: number;
  /** Greyed out until the first streak day. */
  lit?: boolean;
};

/** Flame for the streak screen: orange with a light core, like the streak reference. */
export function StreakFlame({ size, lit = true }: StreakFlameProps) {
  const palette = lit ? LIT : UNLIT;
  const id = lit ? 'streakFlameLit' : 'streakFlameUnlit';

  return (
    <Svg width={size} height={(size * 150) / 120} viewBox="0 0 120 150" fill="none">
      <Defs>
        <LinearGradient id={`${id}Outer`} x1="60" y1="6" x2="60" y2="148" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={palette.outerTop} />
          <Stop offset="1" stopColor={palette.outerBottom} />
        </LinearGradient>
        <LinearGradient id={`${id}Inner`} x1="60" y1="70" x2="60" y2="142" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={palette.innerTop} />
          <Stop offset="1" stopColor={palette.innerBottom} />
        </LinearGradient>
      </Defs>
      <Path d={OUTER_FLAME} fill={`url(#${id}Outer)`} />
      <Path d={INNER_FLAME} fill={`url(#${id}Inner)`} />
    </Svg>
  );
}
