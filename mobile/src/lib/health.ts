import type { BodyMetrics, Goals } from '@/lib/api';

/**
 * Pure health helpers for the profile screen. No React, no network.
 *
 * Sources:
 * - BMI categories: WHO international cut-offs (18.5 / 25 / 30).
 * - Protein minimum: 0.8 g per kg body weight (WHO/IOM dietary reference intake).
 * - Macro split: Acceptable Macronutrient Distribution Ranges (IOM):
 *   protein 10–35%, carbs 45–65%, fat 20–35% of calories.
 *
 * The app only tracks calories and macros, so this can flag energy and macro
 * problems. It cannot detect vitamin or mineral deficiencies.
 */

export type BmiKey = 'underweight' | 'healthy' | 'overweight' | 'obese';

export type DayTotals = { calories: number; protein: number; carbs: number; fat: number };

export type CheckStatus = 'ok' | 'attention' | 'low';

export type NutritionCheck = {
  key: 'calories' | 'protein' | 'macros';
  label: string;
  value: string;
  detail: string;
  status: CheckStatus;
};

export type NutritionVerdict = 'balanced' | 'sufficient' | 'deficient' | 'insufficient-data';

export type NutritionAssessment = {
  verdict: NutritionVerdict;
  verdictLabel: string;
  loggedDays: number;
  checks: NutritionCheck[];
  notes: string[];
};

const CALORIE_LOW_RATIO = 0.85;
const CALORIE_HIGH_RATIO = 1.15;
const PROTEIN_MIN_G_PER_KG = 0.8;
const PROTEIN_MAX_G_PER_KG = 2.2;
const MIN_LOGGED_DAYS = 3;

const MACRO_RANGES = {
  protein: { min: 10, max: 35, label: 'Protein' },
  carbs: { min: 45, max: 65, label: 'Carbs' },
  fat: { min: 20, max: 35, label: 'Fats' },
} as const;

export const BMI_SCALE_MIN = 15;
export const BMI_SCALE_MAX = 40;

export function computeBmi(body: Pick<BodyMetrics, 'heightCm' | 'weightKg'>): number {
  const heightM = body.heightCm / 100;
  return Math.round((body.weightKg / (heightM * heightM)) * 10) / 10;
}

export function bmiCategory(bmi: number): { key: BmiKey; label: string; tone: string } {
  if (bmi < 18.5) return { key: 'underweight', label: 'Underweight', tone: '#9B7759' };
  if (bmi < 25) return { key: 'healthy', label: 'Healthy weight', tone: '#788B68' };
  if (bmi < 30) return { key: 'overweight', label: 'Overweight', tone: '#C49B69' };
  return { key: 'obese', label: 'Obese', tone: '#A0583D' };
}

/** Position (0–100%) of a BMI value on the scale bar. */
export function bmiScalePercent(bmi: number): number {
  const clamped = Math.min(BMI_SCALE_MAX, Math.max(BMI_SCALE_MIN, bmi));
  return ((clamped - BMI_SCALE_MIN) / (BMI_SCALE_MAX - BMI_SCALE_MIN)) * 100;
}

/**
 * Judges the last 7 days of logged intake against the user's goals and body weight.
 * Only days with calories > 0 count as logged days.
 */
export function assessNutrition(
  week: DayTotals[],
  goals: Goals,
  body: Pick<BodyMetrics, 'weightKg'> | null
): NutritionAssessment {
  const logged = week.filter((day) => day.calories > 0);
  const loggedDays = logged.length;

  if (loggedDays === 0) {
    return {
      verdict: 'insufficient-data',
      verdictLabel: 'No meals logged yet',
      loggedDays,
      checks: [],
      notes: ['Log meals on a few days this week to see your nutrition balance.'],
    };
  }

  const avg = (pick: (day: DayTotals) => number) =>
    logged.reduce((sum, day) => sum + pick(day), 0) / loggedDays;
  const avgCalories = avg((day) => day.calories);
  const avgProtein = avg((day) => day.protein);
  const avgCarbs = avg((day) => day.carbs);
  const avgFat = avg((day) => day.fat);

  const checks: NutritionCheck[] = [];
  const notes: string[] = [];

  // 1. Energy intake vs the calorie goal.
  const calorieRatio = goals.calories > 0 ? avgCalories / goals.calories : 0;
  const caloriesStatus: CheckStatus =
    calorieRatio < CALORIE_LOW_RATIO ? 'low' : calorieRatio > CALORIE_HIGH_RATIO ? 'attention' : 'ok';
  checks.push({
    key: 'calories',
    label: 'Calories',
    value: `${Math.round(avgCalories)} kcal/day`,
    detail: `${Math.round(calorieRatio * 100)}% of your ${goals.calories} kcal goal (healthy range 85–115%)`,
    status: caloriesStatus,
  });

  // 2. Protein relative to body weight.
  if (body && body.weightKg > 0) {
    const proteinPerKg = avgProtein / body.weightKg;
    const proteinStatus: CheckStatus =
      proteinPerKg < PROTEIN_MIN_G_PER_KG
        ? 'low'
        : proteinPerKg > PROTEIN_MAX_G_PER_KG
          ? 'attention'
          : 'ok';
    checks.push({
      key: 'protein',
      label: 'Protein',
      value: `${Math.round(avgProtein)} g/day`,
      detail: `${proteinPerKg.toFixed(2)} g per kg body weight (minimum ${PROTEIN_MIN_G_PER_KG} g/kg)`,
      status: proteinStatus,
    });
  } else {
    notes.push('Add your weight to check protein against your body needs.');
  }

  // 3. Macro split as a share of calories from macros.
  const kcalFromProtein = avgProtein * 4;
  const kcalFromCarbs = avgCarbs * 4;
  const kcalFromFat = avgFat * 9;
  const macroKcal = kcalFromProtein + kcalFromCarbs + kcalFromFat;
  if (macroKcal > 0) {
    const shares = {
      protein: (kcalFromProtein / macroKcal) * 100,
      carbs: (kcalFromCarbs / macroKcal) * 100,
      fat: (kcalFromFat / macroKcal) * 100,
    };
    const outOfRange = (Object.keys(MACRO_RANGES) as (keyof typeof MACRO_RANGES)[]).filter((key) => {
      const range = MACRO_RANGES[key];
      return shares[key] < range.min || shares[key] > range.max;
    });
    const split = (Object.keys(MACRO_RANGES) as (keyof typeof MACRO_RANGES)[])
      .map((key) => `${MACRO_RANGES[key].label} ${Math.round(shares[key])}%`)
      .join(' · ');
    checks.push({
      key: 'macros',
      label: 'Macro split',
      value: split,
      detail:
        outOfRange.length === 0
          ? 'Protein 10–35%, carbs 45–65%, fats 20–35% of calories: all in range'
          : `Out of range: ${outOfRange
              .map((key) => `${MACRO_RANGES[key].label} (target ${MACRO_RANGES[key].min}–${MACRO_RANGES[key].max}%)`)
              .join(', ')}`,
      status: outOfRange.length === 0 ? 'ok' : 'attention',
    });
  }

  const hasDeficiency = checks.some((check) => check.status === 'low');
  const hasAttention = checks.some((check) => check.status === 'attention');
  const hasProteinCheck = checks.some((check) => check.key === 'protein');

  let verdict: NutritionVerdict;
  let verdictLabel: string;
  if (!hasProteinCheck || loggedDays < MIN_LOGGED_DAYS) {
    verdict = 'insufficient-data';
    verdictLabel =
      loggedDays < MIN_LOGGED_DAYS
        ? `Log ${MIN_LOGGED_DAYS - loggedDays} more day${MIN_LOGGED_DAYS - loggedDays === 1 ? '' : 's'} for a verdict`
        : 'Add your weight for a verdict';
    if (loggedDays < MIN_LOGGED_DAYS) {
      notes.unshift(`Based on ${loggedDays} logged day${loggedDays === 1 ? '' : 's'}. At least ${MIN_LOGGED_DAYS} are needed for a reliable verdict.`);
    }
  } else if (hasDeficiency) {
    verdict = 'deficient';
    verdictLabel = 'Nutrition deficiency risk';
  } else if (hasAttention) {
    verdict = 'sufficient';
    verdictLabel = 'Enough intake, but not balanced';
  } else {
    verdict = 'balanced';
    verdictLabel = 'Balanced nutrition';
  }

  notes.push('Based on the average of your logged days. Vitamins and minerals are not tracked here.');

  return { verdict, verdictLabel, loggedDays, checks, notes };
}
