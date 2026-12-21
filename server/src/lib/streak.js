import { DailyLog } from '../models/DailyLog.js';
import { shiftDate, utcDateString, weekdayIndex, weekdayName } from './dates.js';

export const MILESTONES = [
  { days: 14, name: 'Fortnight Warrior', reward: 'Consistency badge + 200 pts' },
  { days: 45, name: '45-Day Master', reward: '1 month of Premium free' },
  { days: 90, name: 'Three-Month Legend', reward: 'Exclusive avatar + 1000 pts' },
];

/**
 * Records activity on `today`, the device's calendar date (see lib/dates.js), and recomputes
 * the streak from the meal days stored for this user.
 */
export async function markUserActive(user, today = utcDateString()) {
  const logs = await DailyLog.find({ userId: user.id, 'meals.0': { $exists: true } })
    .sort({ date: -1 })
    .limit(400)
    .select('date');
  const mealDays = new Set(logs.map((log) => log.date));

  let current = 0;
  let cursor = mealDays.has(today) ? today : shiftDate(today, -1);
  while (mealDays.has(cursor)) {
    current += 1;
    cursor = shiftDate(cursor, -1);
  }

  if (current === 0 && user.streak?.lastActiveDate) {
    const yesterday = shiftDate(today, -1);
    current =
      user.streak.lastActiveDate === today
        ? user.streak.current || 1
        : user.streak.lastActiveDate === yesterday
          ? (user.streak.current || 0) + 1
          : 1;
  }
  if (current === 0) {
    current = 1;
  }

  user.streak = {
    current,
    longest: Math.max(user.streak?.longest || 0, current),
    lastActiveDate: today,
  };
  await user.save();
  return user.streak;
}

/** Streak summary for the streak screen. The week runs Sunday to Saturday around `today`. */
export async function buildStreakPayload(user, today = utcDateString()) {
  const weekStart = shiftDate(today, -weekdayIndex(today));
  const weekDates = Array.from({ length: 7 }, (_, index) => shiftDate(weekStart, index));

  const logs = await DailyLog.find({
    userId: user.id,
    date: { $in: weekDates },
    'meals.0': { $exists: true },
  }).select('date');

  const activeDates = new Set(logs.map((log) => log.date));

  const week = weekDates.map((date) => ({
    day: weekdayName(date),
    dayNumber: Number(date.slice(8, 10)),
    done: activeDates.has(date) || (date === today && user.streak?.lastActiveDate === today),
    isToday: date === today,
  }));

  const current = user.streak?.current || 0;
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
    longest: user.streak?.longest || 0,
    totalRecipesCooked: user.totalRecipesCooked || 0,
    points: user.points || 0,
    week,
    milestones,
    daysToNextMilestone: nextMilestone ? nextMilestone.days - current : 0,
  };
}
