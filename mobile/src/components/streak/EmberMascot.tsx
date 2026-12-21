import Svg, { Circle, Ellipse, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

const INK = '#2B1E16';
const ARM = '#E4703A';

/** Four-point sparkle centred on (cx, cy). */
function sparkle(cx: number, cy: number, r: number): string {
  return `M${cx} ${cy - r}Q${cx} ${cy} ${cx + r} ${cy}Q${cx} ${cy} ${cx} ${cy + r}Q${cx} ${cy} ${cx - r} ${cy}Q${cx} ${cy} ${cx} ${cy - r}Z`;
}

type EmberMascotProps = {
  size: number;
};

/**
 * Ember, the streak mascot: a round flame-chef in a toque with arms up to cheer.
 * Drawn for NutriAI in the Warm Earth palette; not a third-party character.
 */
export function EmberMascot({ size }: EmberMascotProps) {
  return (
    <Svg width={size} height={(size * 180) / 160} viewBox="0 0 160 180" fill="none">
      <Defs>
        <LinearGradient id="emberBody" x1="80" y1="30" x2="80" y2="172" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#F7BE76" />
          <Stop offset="1" stopColor="#DE7440" />
        </LinearGradient>
      </Defs>

      {/* Flame flicks peeking out from under the toque */}
      <Path d="M114 86C120 72 114 58 130 34C136 52 142 66 136 88Z" fill="url(#emberBody)" />
      <Path d="M46 86C42 76 42 68 36 58C48 62 52 72 54 86Z" fill="url(#emberBody)" />

      {/* Body and highlight */}
      <Ellipse cx={80} cy={120} rx={58} ry={50} fill="url(#emberBody)" />
      <Ellipse cx={56} cy={102} rx={11} ry={6} fill="#FFFFFF" fillOpacity={0.28} />

      {/* Feet */}
      <Ellipse cx={62} cy={169} rx={12} ry={6.5} fill="#B95D2F" />
      <Ellipse cx={98} cy={169} rx={12} ry={6.5} fill="#B95D2F" />

      {/* Arms up */}
      <Path d="M30 128Q18 116 14 96" stroke={ARM} strokeWidth={12} strokeLinecap="round" fill="none" />
      <Path d="M130 128Q142 116 146 96" stroke={ARM} strokeWidth={12} strokeLinecap="round" fill="none" />

      {/* Cheeks */}
      <Ellipse cx={47} cy={136} rx={8} ry={5} fill="#F27A62" fillOpacity={0.5} />
      <Ellipse cx={113} cy={136} rx={8} ry={5} fill="#F27A62" fillOpacity={0.5} />

      {/* Eyes */}
      <Ellipse cx={62} cy={120} rx={7} ry={8.5} fill={INK} />
      <Ellipse cx={98} cy={120} rx={7} ry={8.5} fill={INK} />
      <Circle cx={64.4} cy={117} r={2.6} fill="#FFFFFF" />
      <Circle cx={100.4} cy={117} r={2.6} fill="#FFFFFF" />

      {/* Open smile with tongue */}
      <Path d="M72 137Q80 151 88 137Z" fill={INK} />
      <Path d="M76 144Q80 141 84 144Q80 148 76 144Z" fill="#E56A6A" />

      {/* Chef toque */}
      <Circle cx={56} cy={52} r={15} fill="#FFFDF8" />
      <Circle cx={80} cy={41} r={18} fill="#FFFDF8" />
      <Circle cx={104} cy={52} r={15} fill="#FFFDF8" />
      <Rect x={46} y={60} width={68} height={20} rx={6} fill="#FFFDF8" stroke="#E2C9AA" strokeWidth={2} />

      {/* Sparkles */}
      <Path d={sparkle(146, 30, 7)} fill="#F2B35C" />
      <Path d={sparkle(14, 26, 6)} fill="#F2B35C" />
    </Svg>
  );
}
