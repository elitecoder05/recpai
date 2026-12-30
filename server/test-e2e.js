process.env.NODE_ENV = 'test';
import http from 'http';

// A valid 1x1 transparent PNG: enough to exercise the image route without a real photo.
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

const results = [];

// Records and prints one check. Failures are counted so the run exits non-zero.
function check(label, passed, detail = '') {
  results.push({ label, passed });
  if (passed) {
    console.log(`✓ ${label}: OK`);
  } else {
    console.log(`✗ ${label}: FAIL${detail ? ` (${detail})` : ''}`);
  }
}

function skip(label, reason) {
  results.push({ label, passed: true, skipped: true });
  console.log(`- ${label}: SKIPPED (${reason})`);
}

// YYYY-MM-DD in local time, `offset` days from today.
function localDate(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function request(server, method, path, headers = {}, body = null) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const options = {
      hostname: '127.0.0.1',
      port: addr.port,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          const json = data ? JSON.parse(data) : {};
          resolve({ status: res.statusCode, data: json });
        } catch {
          resolve({ status: res.statusCode, text: data });
        }
      });
    });

    req.on('error', reject);
    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

async function runTests() {
  console.log('🚀 Starting RecPai 2.0 End-to-End Test Suite...');
  const { default: connectDB } = await import('./src/config/db.js');
  const { seedDemoData } = await import('./src/lib/seed.js');
  const { default: app } = await import('./src/server.js');
  await connectDB();
  await seedDemoData();
  // server.js loads .env on import, so the key is visible from here on.
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY?.trim());
  const server = http.createServer(app);

  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });

  const port = server.address().port;
  console.log(`📡 Test server listening on 127.0.0.1:${port}`);

  let token = '';
  let recipeId = '';
  let postId = '';
  let groupId = '';

  try {
    // 1. Health
    const health = await request(server, 'GET', '/api/health');
    check('Health check', health.status === 200, `HTTP ${health.status}`);

    // 2. Auth: Register / Login
    const testEmail = `tester_${Date.now()}@example.com`;
    const regRes = await request(server, 'POST', '/api/auth/register', {}, {
      name: 'Chef Tester',
      email: testEmail,
      password: 'password123',
    });
    check('Register user', regRes.status === 201, `HTTP ${regRes.status}`);
    token = regRes.data.token;

    const authHeaders = { Authorization: `Bearer ${token}` };

    // 3. Auth Me
    const meRes = await request(server, 'GET', '/api/auth/me', authHeaders);
    check('Auth /me', meRes.status === 200 && meRes.data.user.email === testEmail, `HTTP ${meRes.status}`);

    // 4. Update Goals
    const goalsRes = await request(server, 'PUT', '/api/auth/goals', authHeaders, {
      calories: 2200,
      protein: 150,
      carbs: 220,
      fat: 65,
    });
    check('Update Goals', goalsRes.status === 200 && goalsRes.data.goals.calories === 2200, `HTTP ${goalsRes.status}`);

    // 4b. Body metrics (age, height, weight) used for BMI
    const badBodyRes = await request(server, 'PUT', '/api/auth/body', authHeaders, { age: 5, heightCm: 172, weightKg: 68 });
    const bodyRes = await request(server, 'PUT', '/api/auth/body', authHeaders, { age: 28, heightCm: 172, weightKg: 68.4 });
    const statsBodyRes = await request(server, 'GET', '/api/auth/stats', authHeaders);
    check(
      'Save Body Metrics (validation + save + stats)',
      badBodyRes.status === 400 &&
        bodyRes.status === 200 &&
        bodyRes.data.body.weightKg === 68.4 &&
        statsBodyRes.data.body?.heightCm === 172,
      `HTTP ${badBodyRes.status}/${bodyRes.status}/${statsBodyRes.status}`
    );

    // 5. AI Detection. Needs a real Gemini key. A valid image checks the route, not food recognition.
    if (hasGeminiKey) {
      const detectRes = await request(server, 'POST', '/api/ai/detect', authHeaders, {
        imageBase64: TINY_PNG_BASE64,
        mimeType: 'image/png',
      });
      check(
        'AI Detect (returns a food assessment)',
        detectRes.status === 200 && typeof detectRes.data.assessment?.foodDetected === 'boolean',
        `HTTP ${detectRes.status} ${detectRes.data?.message || ''}`.trim()
      );
    } else {
      skip('AI Detect', 'GEMINI_API_KEY not set');
    }

    // 6. AI Recipe Generation (with cuisine & servings)
    const recipeGenRes = await request(server, 'POST', '/api/ai/recipe', authHeaders, {
      cuisine: 'Indian',
      servings: 3,
    });
    check(
      'AI Recipe Generate',
      recipeGenRes.status === 200 && recipeGenRes.data.recipe.servings === 3,
      `HTTP ${recipeGenRes.status}`
    );
    const generatedRecipe = recipeGenRes.data.recipe;

    // 7. Save Recipe
    const saveRecipeRes = await request(server, 'POST', '/api/recipes', authHeaders, {
      recipe: generatedRecipe,
    });
    check('Save Recipe', saveRecipeRes.status === 201, `HTTP ${saveRecipeRes.status}`);
    recipeId = saveRecipeRes.data.recipe._id || saveRecipeRes.data.recipe.id;

    // 8. Get Recipes List
    const listRecipeRes = await request(server, 'GET', '/api/recipes', authHeaders);
    check('List Recipes', listRecipeRes.status === 200 && listRecipeRes.data.recipes.length > 0, `HTTP ${listRecipeRes.status}`);

    // 9. Scalable Servings & Meal Logging
    const mealLogRes = await request(server, 'POST', '/api/meals/log', authHeaders, {
      recipeId,
      servings: 4, // Scaled to 4 servings
    });
    check('Log Meal with Scaled Servings (4 portions)', mealLogRes.status === 201, `HTTP ${mealLogRes.status}`);

    // 10. Nutrition Summary
    const nutSummaryRes = await request(server, 'GET', '/api/nutrition/summary', authHeaders);
    check(
      'Nutrition Summary',
      nutSummaryRes.status === 200 && nutSummaryRes.data.today.calories > 0,
      `HTTP ${nutSummaryRes.status}`
    );

    // 10b. Balance check window: the profile screen judges the 7 full days ending yesterday
    const windowRes = await request(server, 'GET', `/api/nutrition/summary?date=${localDate(-1)}`, authHeaders);
    check(
      'Nutrition window ends yesterday (7 days)',
      windowRes.status === 200 &&
        windowRes.data.week.length === 7 &&
        windowRes.data.week[6].date === localDate(-1),
      `HTTP ${windowRes.status}`
    );

    // 11. Today's Logged Meals
    const mealsRes = await request(server, 'GET', '/api/meals', authHeaders);
    check('Get Meals', mealsRes.status === 200 && mealsRes.data.log.meals.length > 0, `HTTP ${mealsRes.status}`);

    // 12. Streak & Milestones
    const streakRes = await request(server, 'GET', '/api/streak', authHeaders);
    check('Get Streak', streakRes.status === 200 && streakRes.data.streak.current >= 1, `HTTP ${streakRes.status}`);

    // 13. Claim Milestone. Milestones are 7, 30, 90, 180 and 365 days (MILESTONES in src/lib/streak.js).
    // Today's meal is logged above; seed the six days before it so the streak reaches 7.
    const { User } = await import('./src/models/User.js');
    const { DailyLog } = await import('./src/models/DailyLog.js');
    const { shiftDate } = await import('./src/lib/dates.js');
    const userDoc = await User.findOne({ email: testEmail });
    const serverToday = mealsRes.data.log.date;
    for (let offset = 1; offset <= 6; offset += 1) {
      await DailyLog.findOneAndUpdate(
        { userId: userDoc.id, date: shiftDate(serverToday, -offset) },
        { $push: { meals: { title: 'Seeded meal', calories: 400, protein: 20, carbs: 40, fat: 10 } } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }

    const tooEarlyRes = await request(server, 'POST', '/api/streak/claim', authHeaders, { days: 30 });
    check('Milestone locked until streak reaches it', tooEarlyRes.status === 400, `HTTP ${tooEarlyRes.status}`);

    const claimRes = await request(server, 'POST', '/api/streak/claim', authHeaders, { days: 7 });
    check(
      'Claim Milestone (7 days)',
      claimRes.status === 200 && String(claimRes.data.message).includes('Beginner Chef'),
      `HTTP ${claimRes.status} ${claimRes.data?.message || ''}`.trim()
    );

    // 14. Community Groups (Create Group)
    const createGroupRes = await request(server, 'POST', '/api/community/groups', authHeaders, {
      name: 'Family Chefs',
      kind: 'Family',
    });
    check('Create Community Group', createGroupRes.status === 201, `HTTP ${createGroupRes.status}`);
    groupId = createGroupRes.data.group.id || createGroupRes.data.group._id;

    // 15. Share Recipe to Group
    const shareRes = await request(server, 'POST', `/api/community/groups/${groupId}/share`, authHeaders, {
      recipeId,
      text: 'Made this for dinner with scalable servings!',
    });
    check('Share Recipe to Group', shareRes.status === 201, `HTTP ${shareRes.status}`);

    // 16. Create Community Post
    const createPostRes = await request(server, 'POST', '/api/community/posts', authHeaders, {
      text: 'Excited about NutriAI 2.0!',
      recipeId,
    });
    check('Create Community Post', createPostRes.status === 201, `HTTP ${createPostRes.status}`);
    postId = createPostRes.data.post.id || createPostRes.data.post._id;

    // 17. Like Post
    const likeRes = await request(server, 'POST', `/api/community/posts/${postId}/like`, authHeaders, {});
    check('Like Post', likeRes.status === 200 && likeRes.data.likes > 0, `HTTP ${likeRes.status}`);

    // 18. Add Comment to Post
    const commentRes = await request(server, 'POST', `/api/community/posts/${postId}/comments`, authHeaders, {
      text: 'Looks so healthy and delicious!',
    });
    check('Add Comment to Post', commentRes.status === 201 && Boolean(commentRes.data.comment?.text), `HTTP ${commentRes.status}`);

    // 19. Community Challenges
    const challengesRes = await request(server, 'GET', '/api/community/challenges', authHeaders);
    check(
      'Get Challenges',
      challengesRes.status === 200 && challengesRes.data.challenges.length > 0,
      `HTTP ${challengesRes.status}`
    );

    // 20. Subscription Purchase (Yearly)
    const purchaseRes = await request(server, 'POST', '/api/subscription/purchase', authHeaders, {
      plan: 'yearly',
    });
    check(
      'Subscription Purchase (Yearly)',
      purchaseRes.status === 200 && purchaseRes.data.subscription.plan === 'yearly',
      `HTTP ${purchaseRes.status}`
    );

    // 21. Subscription Cancel
    const cancelRes = await request(server, 'POST', '/api/subscription/cancel', authHeaders, {});
    check(
      'Subscription Cancel (revert to Free)',
      cancelRes.status === 200 && cancelRes.data.subscription.plan === 'free',
      `HTTP ${cancelRes.status}`
    );

    const failed = results.filter((r) => !r.passed);
    const passedCount = results.filter((r) => r.passed && !r.skipped).length;
    const skippedCount = results.filter((r) => r.skipped).length;
    if (failed.length === 0) {
      console.log(`\n🎉 ALL CHECKS PASSED: ${passedCount} passed, ${skippedCount} skipped.`);
    } else {
      console.log(`\n❌ ${failed.length} CHECK(S) FAILED: ${passedCount} passed, ${skippedCount} skipped.`);
      for (const item of failed) console.log(`   - ${item.label}`);
      process.exitCode = 1;
    }
  } catch (err) {
    console.error('❌ Test failed with error:', err);
    process.exitCode = 1;
  } finally {
    server.close();
    process.exit(process.exitCode || 0);
  }
}

runTests();
