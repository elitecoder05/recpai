import type { BodyMetrics, Goals } from '@/lib/api';

/**
 * Pure health helpers for the Body & Health card. No React, no network.
 *
 * Standards used:
 * - BMI = weight (kg) / height (m)². Adult categories use the WHO international
 *   cut-offs: under 18.5, healthy 18.5–24.9, overweight 25–29.9, obese 30 and above.
 * - Healthy weight for a height: the weights that give a BMI of 18.5–24.9.
 * - Under 18: BMI has to be read against age- and sex-specific growth charts, so
 *   no adult category is given.
 * - Protein minimum 0.8 g per kg body weight (WHO/IOM dietary reference intake).
 * - Macro split: IOM Acceptable Macronutrient Distribution Ranges:
 *   protein 10–35%, carbs 45–65%, fat 20–35% of calories.
 *
 * The app tracks calories and macros only, so it can flag energy and macro
 * problems. It cannot detect vitamin or mineral deficiencies.
 */

export const ADULT_AGE = 18;
export const BMI_SCALE_MIN = 15;
export const BMI_SCALE_MAX = 40;

const UNDERWEIGHT_BELOW = 18.5;
const OVERWEIGHT_FROM = 25;
const OBESE_FROM = 30;
const HEALTHY_BMI_MIN = 18.5;
const HEALTHY_BMI_MAX = 24.9;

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

const UNDER_AGE_TONE = '#7D6E60';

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

/** 'low' beats 'attention' beats 'ok'. 'none' when too few days are logged to judge. */
export type IntakeSignal = 'low' | 'attention' | 'ok' | 'none';

export type NutritionVerdict = 'balanced' | 'sufficient' | 'deficient' | 'insufficient-data';

export type IntakeAssessment = {
  signal: IntakeSignal;
  /** Days in the window that had any meals logged. */
  loggedDays: number;
  /** Days in the window that was judged. The caller decides this. */
  windowDays: number;
  checks: NutritionCheck[];
  notes: string[];
};

export type BodyAnalysis = {
  bmi: number;
  /** Null under 18, where no adult category applies. */
  category: BmiKey | null;
  categoryLabel: string;
  tone: string;
  /** Null under 18. */
  healthyWeight: { minKg: number; maxKg: number } | null;
  weightAdvice: string | null;
  ageNote: string | null;
  verdict: NutritionVerdict;
  verdictLabel: string;
  verdictReason: string;
  /** Null when the recent logs could not be loaded. */
  intake: IntakeAssessment | null;
};

const round1 = (value: number) => Math.round(value * 10) / 10;

export function feetInchesToCm(feet: number, inches: number): number {
  return Math.round((feet * 12 + inches) * 2.54);
}

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cm / 2.54);
  return { feet: Math.floor(totalInches / 12), inches: totalInches % 12 };
}

export function computeBmi(body: Pick<BodyMetrics, 'heightCm' | 'weightKg'>): number {
  const heightM = body.heightCm / 100;
  return round1(body.weightKg / (heightM * heightM));
}

export function bmiCategory(bmi: number): { key: BmiKey; label: string; tone: string } {
  if (bmi < UNDERWEIGHT_BELOW) return { key: 'underweight', label: 'Underweight', tone: '#9B7759' };
  if (bmi < OVERWEIGHT_FROM) return { key: 'healthy', label: 'Healthy weight', tone: '#788B68' };
  if (bmi < OBESE_FROM) return { key: 'overweight', label: 'Overweight', tone: '#C49B69' };
  return { key: 'obese', label: 'Obese', tone: '#A0583D' };
}

/** Position (0–100%) of a BMI value on the scale bar. */
export function bmiScalePercent(bmi: number): number {
  const clamped = Math.min(BMI_SCALE_MAX, Math.max(BMI_SCALE_MIN, bmi));
  return ((clamped - BMI_SCALE_MIN) / (BMI_SCALE_MAX - BMI_SCALE_MIN)) * 100;
}

/** Weights (kg) that give a healthy BMI at this height. */
export function healthyWeightRange(heightCm: number): { minKg: number; maxKg: number } {
  const heightM = heightCm / 100;
  return {
    minKg: round1(HEALTHY_BMI_MIN * heightM * heightM),
    maxKg: round1(HEALTHY_BMI_MAX * heightM * heightM),
  };
}

function weightAdviceFor(
  category: BmiKey,
  weightKg: number,
  range: { minKg: number; maxKg: number }
): string | null {
  if (category === 'underweight') {
    const gain = Math.max(0.1, round1(range.minKg - weightKg));
    return `About ${gain} kg more would bring you into the healthy range.`;
  }
  if (category === 'overweight' || category === 'obese') {
    const loss = Math.max(0.1, round1(weightKg - range.maxKg));
    return `About ${loss} kg less would bring you into the healthy range.`;
  }
  return null;
}

/**
 * Reads the days passed in (normally the 7 full days before today) against the
 * user's goals and body weight. Only days with calories > 0 count as logged days.
 * The caller should leave out today: it is still in progress, so a partly logged
 * day would pull the averages down and show a false deficiency.
 */
export function assessIntake(
  week: DayTotals[],
  goals: Goals,
  body: Pick<BodyMetrics, 'weightKg'>
): IntakeAssessment {
  const logged = week.filter((day) => day.calories > 0);
  const loggedDays = logged.length;
  const windowDays = week.length;

  if (loggedDays === 0) {
    return {
      signal: 'none',
      loggedDays,
      windowDays,
      checks: [],
      notes: ['No meals logged in this window yet. Today is checked once the day is over.'],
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
  if (body.weightKg > 0) {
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

  if (loggedDays < MIN_LOGGED_DAYS) {
    notes.push(
      `Based on ${loggedDays} logged day${loggedDays === 1 ? '' : 's'}. At least ${MIN_LOGGED_DAYS} are needed for a reliable check.`
    );
  }
  notes.push('Based on the average of your logged days. Vitamins and minerals are not tracked here.');

  const signal: IntakeSignal =
    loggedDays < MIN_LOGGED_DAYS
      ? 'none'
      : checks.some((check) => check.status === 'low')
        ? 'low'
        : checks.some((check) => check.status === 'attention')
          ? 'attention'
          : 'ok';

  return { signal, loggedDays, windowDays, checks, notes };
}

type Judgement = { verdict: NutritionVerdict; verdictLabel: string; verdictReason: string };

const NEED_LOGS = `Log meals on ${MIN_LOGGED_DAYS} full days to check your intake against this.`;

/**
 * Combines the weight category with the intake signal.
 * - Underweight: deficient.
 * - Healthy weight: intake decides (low → deficient, off-target → sufficient, on target → balanced).
 * - Overweight or obese: deficient only if intake is low, otherwise sufficient.
 * - Under 18: the intake alone decides.
 * With no logs, the BMI alone gives a "likely" result, and the reason says what to log.
 */
function judge(category: BmiKey | null, signal: IntakeSignal): Judgement {
  if (category === null) {
    if (signal === 'low') {
      return {
        verdict: 'deficient',
        verdictLabel: 'Nutrition deficient',
        verdictReason: 'Your recent intake is below what your body needs. Add protein and energy-rich foods.',
      };
    }
    if (signal === 'attention') {
      return {
        verdict: 'sufficient',
        verdictLabel: 'Nutrition sufficient',
        verdictReason: 'Your intake covers your needs, but it is above target or not balanced.',
      };
    }
    if (signal === 'ok') {
      return {
        verdict: 'balanced',
        verdictLabel: 'Nutrition balanced',
        verdictReason: 'Your recent intake is on target and balanced.',
      };
    }
    return {
      verdict: 'insufficient-data',
      verdictLabel: 'Not enough meal logs yet',
      verdictReason: NEED_LOGS,
    };
  }

  if (category === 'underweight') {
    if (signal === 'low') {
      return {
        verdict: 'deficient',
        verdictLabel: 'Nutrition deficient',
        verdictReason: 'Your BMI is below the healthy range and your recent intake is below what your body needs.',
      };
    }
    if (signal === 'none') {
      return {
        verdict: 'deficient',
        verdictLabel: 'Likely deficient (from BMI)',
        verdictReason: `Your BMI is below the healthy range. ${NEED_LOGS}`,
      };
    }
    return {
      verdict: 'deficient',
      verdictLabel: 'Nutrition deficient',
      verdictReason: 'Your BMI is below the healthy range, which points to nutrition deficiency.',
    };
  }

  if (category === 'healthy') {
    if (signal === 'low') {
      return {
        verdict: 'deficient',
        verdictLabel: 'Nutrition deficient',
        verdictReason: 'Your BMI is healthy, but your recent intake is below what your body needs.',
      };
    }
    if (signal === 'attention') {
      return {
        verdict: 'sufficient',
        verdictLabel: 'Nutrition sufficient',
        verdictReason: 'Your BMI is healthy, but your intake is above target or not balanced.',
      };
    }
    if (signal === 'ok') {
      return {
        verdict: 'balanced',
        verdictLabel: 'Nutrition balanced',
        verdictReason: 'Your BMI is healthy and your recent intake is on target and balanced.',
      };
    }
    return {
      verdict: 'balanced',
      verdictLabel: 'Likely balanced (from BMI)',
      verdictReason: `Your BMI is healthy. ${NEED_LOGS}`,
    };
  }

  // Overweight or obese.
  if (signal === 'low') {
    return {
      verdict: 'deficient',
      verdictLabel: 'Nutrition deficient',
      verdictReason:
        'Your BMI is above the healthy range, but your protein or calories are too low for your body. Keep protein high while you adjust your weight.',
    };
  }
  if (signal === 'attention') {
    return {
      verdict: 'sufficient',
      verdictLabel: 'Nutrition sufficient',
      verdictReason:
        'Your BMI is above the healthy range, and your intake is above target or not balanced. Smaller portions and more vegetables and protein can help.',
    };
  }
  if (signal === 'ok') {
    return {
      verdict: 'sufficient',
      verdictLabel: 'Nutrition sufficient',
      verdictReason:
        'Your intake is on target, but your BMI is above the healthy range. Small cuts in portions or calorie-dense foods can help.',
    };
  }
  return {
    verdict: 'sufficient',
    verdictLabel: 'Likely sufficient (from BMI)',
    verdictReason: `Your BMI is above the healthy range. ${NEED_LOGS}`,
  };
}

/** Full Body & Health analysis: BMI, weight status, and nutrition verdict. */
export function analyzeBody(body: BodyMetrics, intake: IntakeAssessment | null): BodyAnalysis {
  const bmi = computeBmi(body);
  const underAge = body.age !== null && body.age < ADULT_AGE;
  const category = underAge ? null : bmiCategory(bmi);
  const healthyWeight = underAge ? null : healthyWeightRange(body.heightCm);
  const judged = judge(category?.key ?? null, intake?.signal ?? 'none');

  return {
    bmi,
    category: category?.key ?? null,
    categoryLabel: category?.label ?? 'Growth chart needed',
    tone: category?.tone ?? UNDER_AGE_TONE,
    healthyWeight,
    weightAdvice: category && healthyWeight ? weightAdviceFor(category.key, body.weightKg, healthyWeight) : null,
    ageNote: underAge
      ? 'Under 18, BMI is judged against age- and sex-specific growth charts, so no category is shown here. A doctor or dietitian can read growth against those charts.'
      : null,
    verdict: judged.verdict,
    verdictLabel: judged.verdictLabel,
    verdictReason: judged.verdictReason,
    intake,
  };
}
