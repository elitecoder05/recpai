import { Router } from 'express';

import { requireAuth } from '../lib/auth.js';
import { buildStreakPayload, currentStreak, describeMilestone, isMilestoneDay } from '../lib/streak.js';
import { User } from '../models/User.js';

const router = Router();

router.get('/', requireAuth, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }

  const streak = await buildStreakPayload(user, req.localToday);
  return res.json({ streak });
});

router.post('/claim', requireAuth, async (req, res) => {
  const { days } = req.body || {};
  const milestoneDays = Number(days);
  const user = await User.findById(req.userId);
  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }

  if (!isMilestoneDay(milestoneDays)) {
    return res.status(400).json({ message: 'Invalid milestone.' });
  }

  const milestone = describeMilestone(milestoneDays);

  const streakDays = await currentStreak(user, req.localToday);
  if (streakDays < milestone.days) {
    return res.status(400).json({ message: 'Milestone not yet reached.' });
  }

  user.claimedMilestones = user.claimedMilestones || [];
  if (user.claimedMilestones.map(Number).includes(milestone.days)) {
    return res.status(400).json({ message: 'Reward already claimed.' });
  }

  user.claimedMilestones.push(milestone.days);

  const rewardMessage = `Unlocked ${milestone.name}: ${milestone.reward}`;

  await user.save();
  const streak = await buildStreakPayload(user, req.localToday);
  return res.json({
    streak,
    user: {
      id: user.id,
      points: user.points,
      subscription: user.subscription,
    },
    message: rewardMessage,
  });
});

export default router;
