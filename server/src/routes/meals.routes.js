import { Router } from 'express';

import { requireAuth } from '../lib/auth.js';
import { isDateString } from '../lib/dates.js';
import { recordMealLogged } from '../lib/streak.js';
import { DailyLog } from '../models/DailyLog.js';
import { Recipe } from '../models/Recipe.js';
import { User } from '../models/User.js';

const router = Router();

router.post('/log', requireAuth, async (req, res) => {
  const { recipeId, date } = req.body || {};

  const recipe = await Recipe.findById(recipeId);
  if (!recipe) {
    return res.status(404).json({ message: 'Recipe not found.' });
  }

  const user = await User.findById(req.userId);
  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }

  // Daily logs track one person's intake, so nutrition is stored per-serving
  // regardless of how many people the recipe was cooked for.
  const meal = {
    recipeId: recipe.id || recipe._id,
    title: recipe.title,
    cuisine: recipe.cuisine || 'Balanced',
    imageUrl: recipe.imageUrl || '',
    servings: 1,
    calories: Math.round(recipe.nutrition?.calories || 0),
    protein: Math.round(recipe.nutrition?.protein || 0),
    carbs: Math.round(recipe.nutrition?.carbs || 0),
    fat: Math.round(recipe.nutrition?.fat || 0),
    createdAt: new Date(),
  };

  // Logs are keyed by the device's calendar date, the same key the app shows.
  const dateString = isDateString(date) ? date : req.localToday;

  const log = await DailyLog.findOneAndUpdate(
    { userId: req.userId, date: dateString },
    { $push: { meals: meal } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  user.totalRecipesCooked = (user.totalRecipesCooked || 0) + 1;
  user.points = (user.points || 0) + 25;
  await user.save();
  await recordMealLogged(user, req.localToday);

  return res.status(201).json({ log, streak: user.streak, points: user.points });
});

router.get('/', requireAuth, async (req, res) => {
  const dateString = isDateString(req.query.date) ? req.query.date : req.localToday;

  const log = await DailyLog.findOne({ userId: req.userId, date: dateString });
  return res.json({
    log: log || {
      date: dateString,
      meals: [],
      totals: { calories: 0, protein: 0, carbs: 0, fat: 0 },
    },
  });
});

export default router;
