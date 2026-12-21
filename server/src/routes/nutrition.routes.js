import { Router } from 'express';

import { requireAuth } from '../lib/auth.js';
import { isDateString, shiftDate, weekdayName } from '../lib/dates.js';
import { DailyLog } from '../models/DailyLog.js';
import { User } from '../models/User.js';

const router = Router();

router.get('/summary', requireAuth, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }

  const targetDateStr = isDateString(req.query.date) ? req.query.date : req.localToday;

  // The seven days ending on the target date, oldest first.
  const dates = Array.from({ length: 7 }, (_, index) => shiftDate(targetDateStr, index - 6));

  const logs = await DailyLog.find({ userId: req.userId, date: { $in: dates } });
  const logByDate = new Map(logs.map((log) => [log.date, log]));

  const week = dates.map((date) => {
    const totals = logByDate.get(date)?.totals || { calories: 0, protein: 0, carbs: 0, fat: 0 };
    return {
      date,
      day: weekdayName(date),
      calories: totals.calories,
      protein: totals.protein,
      carbs: totals.carbs,
      fat: totals.fat,
    };
  });

  const targetTotals = logByDate.get(targetDateStr)?.totals || { calories: 0, protein: 0, carbs: 0, fat: 0 };

  return res.json({
    today: { date: targetDateStr, ...targetTotals },
    week,
    targets: user.goals,
  });
});

export default router;
