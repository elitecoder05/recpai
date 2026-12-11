import { Pressable, Text, View, type TextStyle, type ViewStyle } from 'react-native';

import { NutriColors } from '@/constants/nutri';
import { useAppFrame } from '@/hooks/use-app-frame';
import type { BodyMetrics } from '@/lib/api';
import {
  BMI_SCALE_MAX,
  BMI_SCALE_MIN,
  bmiCategory,
  bmiScalePercent,
  computeBmi,
  type CheckStatus,
  type NutritionAssessment,
  type NutritionVerdict,
} from '@/lib/health';

const BMI_SEGMENTS = [
  { label: 'Under', from: BMI_SCALE_MIN, to: 18.5, color: '#C9A77F' },
  { label: 'Healthy', from: 18.5, to: 25, color: '#788B68' },
  { label: 'Over', from: 25, to: 30, color: '#C49B69' },
  { label: 'Obese', from: 30, to: BMI_SCALE_MAX, color: '#A0583D' },
];

const VERDICT_COLORS: Record<NutritionVerdict, string> = {
  balanced: '#788B68',
  sufficient: '#C49B69',
  deficient: '#A0583D',
  'insufficient-data': NutriColors.textDim,
};

const STATUS_STYLE: Record<CheckStatus, { label: string; color: string }> = {
  ok: { label: 'On track', color: '#788B68' },
  attention: { label: 'Check', color: '#C49B69' },
  low: { label: 'Low', color: '#A0583D' },
};

type BodyHealthCardProps = {
  body: BodyMetrics | null;
  assessment: NutritionAssessment | null;
  onAdd: () => void;
};

export function BodyHealthCard({ body, assessment, onAdd }: BodyHealthCardProps) {
  const { scale } = useAppFrame();

  if (!body) {
    return (
      <View style={emptyCard(scale)}>
        <Text style={emptyTitle(scale)}>Add your body details</Text>
        <Text style={emptyBody(scale)}>
          Enter your age, height and weight to see your BMI and whether your recent nutrition is
          deficient, sufficient or balanced.
        </Text>
        <Pressable onPress={onAdd} style={({ pressed }) => [addButton(scale), pressed && styles.pressed]}>
          <Text style={addButtonText(scale)}>Add details</Text>
        </Pressable>
      </View>
    );
  }

  const bmi = computeBmi(body);
  const category = bmiCategory(bmi);
  const markerLeft = `${bmiScalePercent(bmi)}%` as `${number}%`;

  return (
    <View style={card(scale)}>
      <View style={bmiRow(scale)}>
        <View>
          <Text style={bmiLabel(scale)}>Body Mass Index</Text>
          <Text style={bmiValue(scale)}>{bmi.toFixed(1)}</Text>
        </View>
        <View style={categoryPill(scale, category.tone)}>
          <Text style={categoryText(scale, category.tone)}>{category.label}</Text>
        </View>
      </View>

      <View style={scaleTrack(scale)}>
        {BMI_SEGMENTS.map((segment) => (
          <View
            key={segment.label}
            style={[styles.segment, { flex: segment.to - segment.from, backgroundColor: segment.color }]}
          />
        ))}
        <View style={[marker(scale), { left: markerLeft }]} />
      </View>
      <View style={scaleLabels(scale)}>
        {BMI_SEGMENTS.map((segment) => (
          <Text key={segment.label} style={[scaleLabel(scale), { flex: segment.to - segment.from }]}>
            {segment.label}
          </Text>
        ))}
      </View>

      <Text style={bodyMeta(scale)}>
        {[body.age ? `${body.age} yrs` : null, `${body.heightCm} cm`, `${body.weightKg} kg`]
          .filter(Boolean)
          .join(' · ')}
      </Text>

      <View style={divider(scale)} />

      <Text style={sectionLabel(scale)}>Nutrition balance · last 7 days</Text>
      {assessment ? (
        <>
          <Text style={verdictText(scale, VERDICT_COLORS[assessment.verdict])}>{assessment.verdictLabel}</Text>
          <Text style={verdictMeta(scale)}>{assessment.loggedDays} of 7 days logged</Text>

          {assessment.checks.map((check) => (
            <View key={check.key} style={checkRow(scale)}>
              <View style={styles.checkBody}>
                <View style={checkHeader(scale)}>
                  <Text style={checkLabel(scale)}>{check.label}</Text>
                  <Text style={checkValue(scale)}>{check.value}</Text>
                </View>
                <Text style={checkDetail(scale)}>{check.detail}</Text>
              </View>
              <View style={statusPill(scale, STATUS_STYLE[check.status].color)}>
                <Text style={statusText(scale, STATUS_STYLE[check.status].color)}>
                  {STATUS_STYLE[check.status].label}
                </Text>
              </View>
            </View>
          ))}

          {assessment.notes.map((note) => (
            <Text key={note} style={noteText(scale)}>
              • {note}
            </Text>
          ))}
        </>
      ) : null}

      <Text style={disclaimer(scale)}>
        General guidance based on your logged meals, not medical advice. Talk to a doctor or dietitian for
        health concerns.
      </Text>
    </View>
  );
}

const styles = {
  pressed: { opacity: 0.85 } as ViewStyle,
  segment: { height: '100%' } as ViewStyle,
  checkBody: { flex: 1 } as ViewStyle,
};

function card(scale: number): ViewStyle {
  return {
    marginHorizontal: 26 * scale,
    padding: 18 * scale,
    borderRadius: 20 * scale,
    backgroundColor: NutriColors.card,
    borderWidth: 1,
    borderColor: NutriColors.borderMuted,
  };
}

function emptyCard(scale: number): ViewStyle {
  return { ...card(scale), gap: 8 * scale };
}

function emptyTitle(scale: number): TextStyle {
  return { color: '#27221E', fontSize: 16 * scale, fontWeight: '700' };
}

function emptyBody(scale: number): TextStyle {
  return { color: NutriColors.textDim, fontSize: 13 * scale, lineHeight: 19 * scale };
}

function addButton(scale: number): ViewStyle {
  return {
    alignSelf: 'flex-start',
    marginTop: 4 * scale,
    paddingHorizontal: 18 * scale,
    paddingVertical: 10 * scale,
    borderRadius: 14 * scale,
    backgroundColor: '#986B49',
  };
}

function addButtonText(scale: number): TextStyle {
  return { color: '#FFFFFF', fontSize: 14 * scale, fontWeight: '700' };
}

function bmiRow(scale: number): ViewStyle {
  return {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16 * scale,
  };
}

function bmiLabel(scale: number): TextStyle {
  return { color: NutriColors.textDim, fontSize: 12.5 * scale, fontWeight: '600' };
}

function bmiValue(scale: number): TextStyle {
  return { color: '#27221E', fontSize: 34 * scale, fontWeight: '700', marginTop: 2 * scale };
}

function categoryPill(scale: number, tone: string): ViewStyle {
  return {
    paddingHorizontal: 12 * scale,
    paddingVertical: 6 * scale,
    borderRadius: 999,
    backgroundColor: `${tone}22`,
    borderWidth: 1,
    borderColor: `${tone}66`,
  };
}

function categoryText(scale: number, tone: string): TextStyle {
  return { color: tone, fontSize: 13 * scale, fontWeight: '700' };
}

function scaleTrack(scale: number): ViewStyle {
  return {
    flexDirection: 'row',
    height: 8 * scale,
    borderRadius: 4 * scale,
    overflow: 'visible',
    marginTop: 4 * scale,
  };
}

function marker(scale: number): ViewStyle {
  return {
    position: 'absolute',
    top: -5 * scale,
    marginLeft: -9 * scale,
    width: 18 * scale,
    height: 18 * scale,
    borderRadius: 9 * scale,
    backgroundColor: '#FFFFFF',
    borderWidth: 3 * scale,
    borderColor: '#27221E',
  };
}

function scaleLabels(scale: number): ViewStyle {
  return { flexDirection: 'row', marginTop: 8 * scale };
}

function scaleLabel(scale: number): TextStyle {
  return { color: NutriColors.textFaint, fontSize: 11 * scale, textAlign: 'center' };
}

function bodyMeta(scale: number): TextStyle {
  return { color: NutriColors.textDim, fontSize: 12.5 * scale, marginTop: 10 * scale };
}

function divider(scale: number): ViewStyle {
  return {
    height: 1,
    backgroundColor: NutriColors.divider,
    marginVertical: 16 * scale,
  };
}

function sectionLabel(scale: number): TextStyle {
  return { color: '#27221E', fontSize: 15 * scale, fontWeight: '700' };
}

function verdictText(scale: number, color: string): TextStyle {
  return { color, fontSize: 18 * scale, fontWeight: '700', marginTop: 6 * scale };
}

function verdictMeta(scale: number): TextStyle {
  return { color: NutriColors.textDim, fontSize: 12.5 * scale, marginTop: 2 * scale, marginBottom: 12 * scale };
}

function checkRow(scale: number): ViewStyle {
  return {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12 * scale,
    paddingVertical: 10 * scale,
    borderTopWidth: 1,
    borderTopColor: NutriColors.divider,
  };
}

function checkHeader(scale: number): ViewStyle {
  return { flexDirection: 'row', justifyContent: 'space-between', gap: 8 * scale };
}

function checkLabel(scale: number): TextStyle {
  return { color: '#27221E', fontSize: 14 * scale, fontWeight: '600' };
}

function checkValue(scale: number): TextStyle {
  return { color: '#27221E', fontSize: 13 * scale, fontWeight: '600' };
}

function checkDetail(scale: number): TextStyle {
  return { color: NutriColors.textDim, fontSize: 12 * scale, lineHeight: 17 * scale, marginTop: 3 * scale };
}

function statusPill(scale: number, color: string): ViewStyle {
  return {
    paddingHorizontal: 10 * scale,
    paddingVertical: 4 * scale,
    borderRadius: 999,
    backgroundColor: `${color}22`,
  };
}

function statusText(scale: number, color: string): TextStyle {
  return { color, fontSize: 11.5 * scale, fontWeight: '700' };
}

function noteText(scale: number): TextStyle {
  return { color: NutriColors.textDim, fontSize: 12 * scale, lineHeight: 17 * scale, marginTop: 6 * scale };
}

function disclaimer(scale: number): TextStyle {
  return {
    color: NutriColors.textFaint,
    fontSize: 11 * scale,
    lineHeight: 16 * scale,
    marginTop: 14 * scale,
  };
}
