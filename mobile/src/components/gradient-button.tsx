import { Pressable, Text, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { useAppFrame } from '@/hooks/use-app-frame';

type GradientButtonProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  style?: ViewStyle;
};

export function GradientButton({ label, onPress, disabled, style }: GradientButtonProps) {
  const { scale } = useAppFrame();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        { alignSelf: 'stretch' },
        style,
        pressed && { opacity: 0.85 },
      ]}>
      <LinearGradient
        colors={disabled ? ['#E4D2B8', '#E4D2B8'] : ['#D6B28C', '#986B49']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={{
          height: 62 * scale,
          borderRadius: 19 * scale,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: disabled ? 'rgba(201, 155, 112, 0.25)' : 'rgba(152, 107, 73, 0.35)',
        }}>
        <Text
          style={{
            color: disabled ? '#A18E7C' : '#27221E',
            fontSize: 18 * scale,
            fontWeight: '700',
          }}>
          {label}
        </Text>
      </LinearGradient>
    </Pressable>
  );
}
