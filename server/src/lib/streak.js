import { DailyLog } from '../models/DailyLog.js';
import { shiftDate, utcDateString, weekdayIndex, weekdayName } from './dates.js';

// Streak milestones follow the achievement spec: each one upgrades the user's cooking identity.
export const MILESTONES = [
  { days: 7, name: 'Beginner Chef', reward: 'First consistency achievement.' },
  { days: 30, name: 'Consistent Chef', reward: 'Unlock a special profile badge.' },
  { days: 90, name: 'Food Explorer', reward: 'Unlock an exclusive cooking collection.' },
  { days: 180, name: 'Nutrition Pro', reward: 'Unlock advanced cooking statistics.' },
  { days: 365, name: 'Master Chef', reward: 'Exclusive annual badge and cooking-year recap.', legendary: true },
];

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

  const nextMilestone = MILESTONES.find((milestone) => milestone.days > current);
  const claimedSet = new Set((user.claimedMilestones || []).map(Number));

  const milestones = MILESTONES.map((milestone) => ({
    ...milestone,
    status:
      current >= milestone.days ? 'completed' : milestone === nextMilestone ? 'in-progress' : 'locked',
    claimed: claimedSet.has(milestone.days),
  }));

  return {
    current,
    longest: Math.max(user.streak?.longest || 0, current, longestRun(dates)),
    totalRecipesCooked: user.totalRecipesCooked || 0,
    points: user.points || 0,
    week,
    milestones,
    daysToNextMilestone: nextMilestone ? nextMilestone.days - current : 0,
  };
}
