import { DailyLog } from '../models/DailyLog.js';
import { shiftDate, utcDateString, weekdayIndex, weekdayName } from './dates.js';

// Milestone ladder from the client: 7 days first, then every 30 days forever (30, 60, ... 360, 390, ...).
const FIRST_MILESTONE = 7;
const MILESTONE_STEP = 30;

const NAMED_MILESTONES = {
  7: { name: 'Beginner Chef', reward: 'First consistency achievement.' },
  30: { name: 'Consistent Chef', reward: 'Unlock a special profile badge.' },
  90: { name: 'Food Explorer', reward: 'Unlock an exclusive cooking collection.' },
  180: { name: 'Nutrition Pro', reward: 'Unlock advanced cooking statistics.' },
};
const DEFAULT_MILESTONE = { name: 'Chef Streak', reward: 'Keep your streak going to unlock more cooking rewards.' };

export function isMilestoneDay(days) {
  return days === FIRST_MILESTONE || (days >= MILESTONE_STEP && days % MILESTONE_STEP === 0);
}

export function describeMilestone(days) {
  const info = NAMED_MILESTONES[days] || DEFAULT_MILESTONE;
  return { days, name: info.name, reward: info.reward };
}

/** The milestone before `days` on the ladder, or 0 for the first one. */
export function previousMilestoneDay(days) {
  if (days <= FIRST_MILESTONE) return 0;
  if (days === MILESTONE_STEP) return FIRST_MILESTONE;
  return days - MILESTONE_STEP;
}

/** The smallest ladder milestone strictly above `current`. */
export function nextMilestoneDay(current) {
  if (current < FIRST_MILESTONE) return FIRST_MILESTONE;
  return (Math.floor(current / MILESTONE_STEP) + 1) * MILESTONE_STEP;
}

/**
 * Dates (device calendar dates, see lib/dates.js) on which the user logged a meal, newest first.
 * Only a logged meal counts as a streak day. Opening the app or logging in does not.
 */
async function loggedMealDates(userId) {
  const logs = await DailyLog.find({ userId, 'meals.0': { $exists: true } })
    .sort({ date: -1 })
    .limit(400)
    .select('date');
  return logs.map((log) => log.date);
}

/** Consecutive logged days ending at `today`. Until today is logged, the run ends yesterday. */
function currentRun(loggedDates, today) {
  const logged = new Set(loggedDates);
  let cursor = logged.has(today) ? today : shiftDate(today, -1);
  let run = 0;
  while (logged.has(cursor)) {
    run += 1;
    cursor = shiftDate(cursor, -1);
  }
  return run;
}

/** Longest run of consecutive logged days in `loggedDates`. */
function longestRun(loggedDates) {
  const ordered = [...new Set(loggedDates)].sort();
  let best = 0;
  let run = 0;
  let previous = null;
  for (const date of ordered) {
    run = previous !== null && shiftDate(previous, 1) === date ? run + 1 : 1;
    best = Math.max(best, run);
    previous = date;
  }
  return best;
}

/** Current streak length for `user` as of `today`, counted from their logged meal days. */
export async function currentStreak(user, today = utcDateString()) {
  return currentRun(await loggedMealDates(user.id), today);
}

/** Called after the user logs a meal on `today`. Stores the updated streak summary on the user. */
export async function recordMealLogged(user, today = utcDateString()) {
  const dates = await loggedMealDates(user.id);
  const current = currentRun(dates, today);
  user.streak = {
    current,
    longest: Math.max(user.streak?.longest || 0, current, longestRun(dates)),
    lastActiveDate: today,
  };
  await user.save();
  return user.streak;
}

/** Streak summary for the streak screen. The week runs Sunday to Saturday around `today`. */
export async function buildStreakPayload(user, today = utcDateString()) {
  const dates = await loggedMealDates(user.id);
  const logged = new Set(dates);
  const current = currentRun(dates, today);

  const weekStart = shiftDate(today, -weekdayIndex(today));
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = shiftDate(weekStart, index);
    return {
      day: weekdayName(date),
      dayNumber: Number(date.slice(8, 10)),
      done: logged.has(date),
      isToday: date === today,
    };
  });

  const claimedSet = new Set((user.claimedMilestones || []).map(Number));
  const nextDays = nextMilestoneDay(current);

  const milestoneItem = (days) => {
    const segmentStart = previousMilestoneDay(days);
    const status = current >= days ? 'completed' : days === nextDays ? 'in-progress' : 'locked';
    const progress = Math.max(0, Math.min(1, (current - segmentStart) / (days - segmentStart)));
    return {
      ...describeMilestone(days),
      status,
      claimed: claimedSet.has(days),
      segmentStart,
      progress,
    };
  };

  // Show the last three completed milestones and the next three upcoming ones.
  const completedDays = [];
  for (let days = previousMilestoneDay(nextDays); days > 0 && completedDays.length < 3; days = previousMilestoneDay(days)) {
    completedDays.unshift(days);
  }
  const upcomingDays = [nextDays, nextDays + MILESTONE_STEP, nextDays + 2 * MILESTONE_STEP];
  const milestones = [...completedDays, ...upcomingDays].map(milestoneItem);

  return {
    current,
    longest: Math.max(user.streak?.longest || 0, current, longestRun(dates)),
    totalRecipesCooked: user.totalRecipesCooked || 0,
    points: user.points || 0,
    week,
    milestones,
    daysToNextMilestone: nextDays - current,
  };
}
