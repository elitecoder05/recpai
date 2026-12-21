import type { StreakMilestone, StreakWeekDay } from '@/lib/api';

export type SuggestionKind = 'scan' | 'check' | 'trophy' | 'star';

export type StreakSuggestion = {
  key: string;
  kind: SuggestionKind;
  title: string;
  detail: string;
  /** Screen to open when the row is tapped. */
  href?: '/scan';
};

/** True when today already has a logged meal, which is what the streak counts. */
export function isTodayDone(week: StreakWeekDay[]): boolean {
  return week.some((day) => day.isToday && day.done);
}

/** Line in Ember's speech bubble. */
export function motivationLine(current: number, todayDone: boolean, committed: boolean): string {
  if (current === 0) return "Log your first meal and let's light this up!";
  if (!todayDone) return `Log a meal today to keep your ${current}-day streak going!`;
  if (committed) return 'Locked in. See you tomorrow!';
  return `Tomorrow makes ${current + 1} days, let's go!`;
}

type SuggestionInput = {
  current: number;
  todayDone: boolean;
  nextMilestone: StreakMilestone | null;
  daysToNextMilestone: number;
};

/** Three short tips under the bubble: today's log, the next milestone, and the minimum to keep a streak. */
export function streakSuggestions({
  current,
  todayDone,
  nextMilestone,
  daysToNextMilestone,
}: SuggestionInput): StreakSuggestion[] {
  const today: StreakSuggestion = todayDone
    ? {
        key: 'today',
        kind: 'check',
        title: 'Today is covered',
        detail: 'Your meal today counts. Come back tomorrow to add a day.',
      }
    : {
        key: 'today',
        kind: 'scan',
        title: "Log today's meal",
        detail: current > 0 ? 'One logged meal keeps your streak alive.' : 'One logged meal starts your streak.',
        href: '/scan',
      };

  const milestone: StreakSuggestion = nextMilestone
    ? {
        key: 'milestone',
        kind: 'trophy',
        title: nextMilestone.name,
        detail: `${daysToNextMilestone} days to go · ${nextMilestone.reward}`,
      }
    : {
        key: 'milestone',
        kind: 'trophy',
        title: 'All milestones reached',
        detail: 'Keep logging to hold on to your streak.',
      };

  const tip: StreakSuggestion = {
    key: 'tip',
    kind: 'star',
    title: 'One meal a day is enough',
    detail: 'Any logged meal counts toward today.',
  };

  return [today, milestone, tip];
}
