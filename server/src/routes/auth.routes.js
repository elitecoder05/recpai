import bcrypt from 'bcryptjs';
import { Router } from 'express';
import mongoose from 'mongoose';

import { requireAuth, signToken } from '../lib/auth.js';
import { markUserActive } from '../lib/streak.js';
import { User } from '../models/User.js';

const router = Router();

function createSessionPayload(user, token) {
  return {
    ...(token ? { token } : {}),
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      goals: user.goals,
      body: normalizeBody(user.body),
      subscription: user.subscription,
      points: user.points,
    },
  };
}

// Body metrics are optional: a user may not have filled them in yet.
function normalizeBody(body) {
  if (!body || !Number.isFinite(Number(body.heightCm)) || !Number.isFinite(Number(body.weightKg))) {
    return null;
  }
  return {
    age: Number.isFinite(Number(body.age)) ? Number(body.age) : null,
    heightCm: Number(body.heightCm),
    weightKg: Number(body.weightKg),
  };
}

router.post('/register', async (req, res) => {
  const { name, email, password } = req.body || {};

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email, and password are required.' });
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    return res.status(409).json({ message: 'Email is already registered.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email: email.toLowerCase(), passwordHash });

  const token = signToken(user.id);
  return res.status(201).json(createSessionPayload(user, token));
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.passwordHash || ''))) {
    return res.status(401).json({ message: 'Invalid credentials.' });
  }

  await markUserActive(user, req.localToday);
  const token = signToken(user.id);
  return res.json(createSessionPayload(user, token));
});

router.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }

  await markUserActive(user, req.localToday);
  return res.json(createSessionPayload(user));
});

router.put('/profile', requireAuth, async (req, res) => {
  const { name } = req.body || {};

  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ message: 'A valid name is required.' });
  }

  const user = await User.findByIdAndUpdate(req.userId, { name: name.trim() }, { new: true });
  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }

  return res.json({ user: { id: user.id, name: user.name, email: user.email } });
});

router.put('/goals', requireAuth, async (req, res) => {
  const { calories, protein, carbs, fat } = req.body || {};
  const user = await User.findById(req.userId);
  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }

  const pick = (value, current, min, max) => {
    const numeric = Number(value);
    return Number.isFinite(numeric) && numeric >= min && numeric <= max ? Math.round(numeric) : current;
  };

  user.goals = {
    calories: pick(calories, user.goals?.calories ?? 2000, 800, 6000),
    protein: pick(protein, user.goals?.protein ?? 120, 10, 500),
    carbs: pick(carbs, user.goals?.carbs ?? 250, 10, 800),
    fat: pick(fat, user.goals?.fat ?? 70, 5, 300),
  };
  await user.save();

  return res.json({ goals: user.goals });
});

router.put('/body', requireAuth, async (req, res) => {
  const { age, heightCm, weightKg } = req.body || {};
  const user = await User.findById(req.userId);
  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }

  const ageNum = Number(age);
  const heightNum = Number(heightCm);
  const weightNum = Number(weightKg);
  if (!Number.isInteger(ageNum) || ageNum < 10 || ageNum > 100) {
    return res.status(400).json({ message: 'Age must be a whole number between 10 and 100.' });
  }
  if (!Number.isFinite(heightNum) || heightNum < 100 || heightNum > 250) {
    return res.status(400).json({ message: 'Height must be between 100 and 250 cm.' });
  }
  if (!Number.isFinite(weightNum) || weightNum < 20 || weightNum > 300) {
    return res.status(400).json({ message: 'Weight must be between 20 and 300 kg.' });
  }

  user.body = {
    age: ageNum,
    heightCm: Math.round(heightNum),
    weightKg: Math.round(weightNum * 10) / 10,
  };
  await user.save();

  return res.json({ body: normalizeBody(user.body) });
});

router.get('/stats', requireAuth, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }

  const Recipe = (await import('../models/Recipe.js')).Recipe;
  const recipesCount = await Recipe.countDocuments({ userId: user.id });
  const groupsCount = await (await import('../models/Group.js')).Group.countDocuments({
    members: req.userId,
  });

  return res.json({
    stats: {
      streak: user.streak?.current || 0,
      recipes: recipesCount,
      points: user.points || 0,
      groups: groupsCount,
      totalRecipesCooked: user.totalRecipesCooked || 0,
      memberSince: user.createdAt,
    },
    goals: user.goals,
    body: normalizeBody(user.body),
    subscription: user.subscription,
  });
});

export default router;
