import { useCallback, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';

import { NutriColors } from '@/constants/nutri';
import { useAppFrame } from '@/hooks/use-app-frame';
import {
  BookIcon,
  CardIcon,
  CarbsIcon,
  CheckCircleIcon,
  CheckIcon,
  ChevronRightIcon,
  CloseIcon,
  CrownIcon,
  FatIcon,
  FlameTileIcon,
  GearIcon,
  InfoIcon,
  MailIcon,
  ProteinIcon,
  ShieldIcon,
  SparkleIcon,
  TrophyIcon,
  UsersIcon,
  VerifiedIcon,
} from '@/components/icons';
import { api, type BodyMetrics, type Goals, type Recipe, type Subscription, type UserStats } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { toLocalDateString } from '@/lib/dates';
import { analyzeBody, assessIntake, cmToFeetInches, feetInchesToCm } from '@/lib/health';
import {
  PAYMENT_METHODS,
  PAYMENT_REGION_LABELS,
  paymentMethodById,
  processPayment,
  type PaymentRegion,
} from '@/lib/payments';
import { setPremiumUser } from '@/lib/scan-quota';

import { BodyHealthCard } from '@/components/profile/BodyHealthCard';

const MENU_ROWS = [
  { label: 'Saved Recipes', key: 'recipes', icon: <BookIcon size={21} color={NutriColors.blue} /> },
  { label: 'Groups', key: 'groups', icon: <UsersIcon size={21} color={NutriColors.teal} /> },
  { label: 'Achievements', key: 'points', icon: <TrophyIcon size={21} color={NutriColors.amber} /> },
];

type Plan = 'monthly' | 'yearly';
type InfoKey = 'help' | 'privacy' | 'about' | 'contact';

const PLAN_PRICES: Record<Plan, string> = { monthly: '$9', yearly: '$90' };

const SETTINGS_INFO_ROWS: { key: InfoKey; label: string; icon: React.ReactElement }[] = [
  { key: 'help', label: 'Help Center', icon: <BookIcon size={20} color={NutriColors.blue} /> },
  { key: 'privacy', label: 'Privacy Policy', icon: <ShieldIcon size={20} color={NutriColors.teal} /> },
  { key: 'about', label: 'About', icon: <InfoIcon size={20} color={NutriColors.amber} /> },
  { key: 'contact', label: 'Contact Us', icon: <MailIcon size={20} color={NutriColors.primaryDeep} /> },
];

const INFO_SHEETS: Record<InfoKey, { title: string; blocks: { heading?: string; body: string }[] }> = {
  help: {
    title: 'Help Center',
    blocks: [
      {
        heading: 'How do I scan food?',
        body: 'Open the Scan tab, point your camera at a dish or ingredients and tap the shutter. You can also upload a picture from Photos. Every account starts with 2 free scans — Premium unlocks unlimited scans.',
      },
      {
        heading: 'How do scaled servings work?',
        body: 'On any recipe, use the Scalable Servings stepper to cook for more or fewer people. Ingredients, groceries and nutrition recalculate automatically.',
      },
      {
        heading: 'Where is my grocery list?',
        body: 'After a scan, the recipe screen shows an Estimated Time card and a grocery list of 5–10 products to buy, with pack sizes.',
      },
      {
        heading: 'How do I manage my subscription?',
        body: 'Go to Profile → Subscription to upgrade, switch plans, or cancel. Canceling keeps Premium until the end of the current period.',
      },
      {
        heading: 'Need more help?',
        body: 'Reach us any time from Contact Us — we reply within 24 hours.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    blocks: [
      {
        body: 'Your privacy matters. This policy explains what NutriAI collects and how it is used.',
      },
      {
        heading: 'What we collect',
        body: 'Your account name and email, the photos you choose to scan, ingredients you add, recipes you save, and the meals you log.',
      },
      {
        heading: 'How we use it',
        body: 'Scanned photos are sent to our AI service only to detect ingredients and generate your recipe. Your data is never sold or shared with advertisers.',
      },
      {
        heading: 'Storage & security',
        body: 'Data is stored on secured servers with encrypted transport. You can request a copy or deletion of your data at any time via Contact Us.',
      },
      {
        heading: 'Children',
        body: 'NutriAI is not directed at children under 13, and we do not knowingly collect their data.',
      },
    ],
  },
  about: {
    title: 'About',
    blocks: [
      {
        heading: 'RecPai 2.0 (NutriAI) — v1.0.0',
        body: 'NutriAI turns any photo of food or ingredients into a practical home-cooked recipe with realistic nutrition, scalable servings and a ready-to-buy grocery list.',
      },
      {
        heading: 'Under the hood',
        body: 'AI recipe generation powered by Gemini 2.5 Flash with a resilient fallback engine, and a dual-mode backend (MongoDB + embedded store) so the app works everywhere.',
      },
      {
        heading: 'Our promise',
        body: 'Real food, honest numbers. Nutrition values are estimates to guide healthier choices, not medical advice.',
      },
    ],
  },
  contact: {
    title: 'Contact Us',
    blocks: [
      {
        heading: 'Support',
        body: 'Questions, feedback or a bug to report? Email us and we will get back to you within 24 hours.',
      },
      {
        heading: 'Email',
        body: 'support@nutriai.app',
      },
      {
        heading: 'Business & partnerships',
        body: 'partners@nutriai.app',
      },
    ],
  },
};

export default function ProfileScreen() {
  const { scale } = useAppFrame();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [stats, setStats] = useState<UserStats | null>(null);
  const [goals, setGoals] = useState<Goals | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [plan, setPlan] = useState<Plan>('yearly');
  const [purchasing, setPurchasing] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [subMessage, setSubMessage] = useState('');
  const [goalsVisible, setGoalsVisible] = useState(false);
  const [goalDraft, setGoalDraft] = useState({ calories: '', protein: '', carbs: '', fat: '' });
  const [savingGoals, setSavingGoals] = useState(false);
  const [body, setBody] = useState<BodyMetrics | null>(null);
  const [week, setWeek] = useState<{ calories: number; protein: number; carbs: number; fat: number }[] | null>(
    null
  );
  const [bodyVisible, setBodyVisible] = useState(false);
  const [bodyDraft, setBodyDraft] = useState({ age: '', heightCm: '', heightFt: '', heightIn: '', weightKg: '' });
  const [heightUnit, setHeightUnit] = useState<'cm' | 'ftin'>('cm');
  const [bodyError, setBodyError] = useState('');
  const [savingBody, setSavingBody] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [recipesModalVisible, setRecipesModalVisible] = useState(false);
  const [myRecipes, setMyRecipes] = useState<Recipe[]>([]);
  const [infoVisible, setInfoVisible] = useState<InfoKey | null>(null);
  const [paymentVisible, setPaymentVisible] = useState(false);
  const [paymentMethodId, setPaymentMethodId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [payload, recipesPayload] = await Promise.all([api.stats(), api.myRecipes()]);
      setStats(payload.stats);
      setGoals(payload.goals);
      setBody(payload.body ?? null);
      setSubscription(payload.subscription);
      setMyRecipes(recipesPayload.recipes);
    } catch {
      // keep previous
    }
    // The balance check uses the 7 full days before today, since today is still in progress.
    // Weekly intake is optional for this section, so a failure here should not block the page.
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    api
      .nutritionSummary(toLocalDateString(yesterday))
      .then((summary) => setWeek(summary.week))
      .catch(() => setWeek(null));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const analysis = useMemo(() => {
    if (!body) return null;
    const intake = goals && week ? assessIntake(week, goals, body) : null;
    return analyzeBody(body, intake);
  }, [goals, week, body]);

  function openBodyEditor() {
    const feetAndInches = body ? cmToFeetInches(body.heightCm) : { feet: 0, inches: 0 };
    setBodyDraft({
      age: body?.age ? String(body.age) : '',
      heightCm: body ? String(body.heightCm) : '',
      heightFt: body ? String(feetAndInches.feet) : '',
      heightIn: body ? String(feetAndInches.inches) : '',
      weightKg: body ? String(body.weightKg) : '',
    });
    setHeightUnit('cm');
    setBodyError('');
    setBodyVisible(true);
  }

  // Switching the height unit converts what is already typed, so the user does not retype it.
  function changeHeightUnit(unit: 'cm' | 'ftin') {
    if (unit === heightUnit) return;
    setBodyDraft((draft) => {
      if (unit === 'ftin') {
        const cm = Number(draft.heightCm);
        if (!(cm > 0)) return draft;
        const { feet, inches } = cmToFeetInches(cm);
        return { ...draft, heightFt: String(feet), heightIn: String(inches) };
      }
      const feet = Number(draft.heightFt);
      if (!(feet > 0)) return draft;
      return { ...draft, heightCm: String(feetInchesToCm(feet, Number(draft.heightIn) || 0)) };
    });
    setHeightUnit(unit);
    setBodyError('');
  }

  async function saveBody() {
    if (savingBody) return;
    const age = Number(bodyDraft.age);
    const weightKg = Number(bodyDraft.weightKg);
    if (!Number.isInteger(age) || age < 10 || age > 100) {
      setBodyError('Enter an age between 10 and 100.');
      return;
    }
    if (heightUnit === 'ftin') {
      const feet = Number(bodyDraft.heightFt);
      const inches = Number(bodyDraft.heightIn);
      if (!Number.isInteger(feet) || feet < 3 || feet > 8) {
        setBodyError('Enter feet between 3 and 8.');
        return;
      }
      if (!Number.isInteger(inches) || inches < 0 || inches > 11) {
        setBodyError('Enter inches between 0 and 11.');
        return;
      }
    }
    const heightCm =
      heightUnit === 'cm'
        ? Number(bodyDraft.heightCm)
        : feetInchesToCm(Number(bodyDraft.heightFt), Number(bodyDraft.heightIn));
    if (!(heightCm >= 100 && heightCm <= 250)) {
      // Name the bounds in the unit the user is typing in. 3 ft 4 in (102 cm) to 8 ft 2 in (249 cm) is the valid feet-and-inches range.
      setBodyError(
        heightUnit === 'cm'
          ? 'Enter a height between 100 and 250 cm.'
          : 'Enter a height between 3 ft 4 in and 8 ft 2 in.'
      );
      return;
    }
    if (!(weightKg >= 20 && weightKg <= 300)) {
      setBodyError('Enter a weight between 20 and 300 kg.');
      return;
    }
    setSavingBody(true);
    setBodyError('');
    try {
      const payload = await api.updateBody({ age, heightCm, weightKg });
      setBody(payload.body);
      setBodyVisible(false);
    } catch (error) {
      setBodyError(error instanceof Error ? error.message : 'Could not save. Please try again.');
    } finally {
      setSavingBody(false);
    }
  }

  function openGoalsEditor() {
    if (!goals) return;
    setGoalDraft({
      calories: String(goals.calories),
      protein: String(goals.protein),
      carbs: String(goals.carbs),
      fat: String(goals.fat),
    });
    setGoalsVisible(true);
  }

  async function saveGoals() {
    if (savingGoals) return;
    setSavingGoals(true);
    try {
      const payload = await api.updateGoals({
        calories: Number(goalDraft.calories) || undefined,
        protein: Number(goalDraft.protein) || undefined,
        carbs: Number(goalDraft.carbs) || undefined,
        fat: Number(goalDraft.fat) || undefined,
      });
      setGoals(payload.goals);
      setGoalsVisible(false);
    } finally {
      setSavingGoals(false);
    }
  }

  function openPaymentSheet() {
    setPaymentMethodId(null);
    setSubMessage('');
    setPaymentVisible(true);
  }

  async function confirmPurchase() {
    const method = paymentMethodById(paymentMethodId);
    if (!method || purchasing) return;
    setPurchasing(true);
    setSubMessage('');
    try {
      await processPayment(method);
      const payload = await api.purchase(plan);
      await setPremiumUser(true);
      setSubscription(payload.subscription);
      setSubMessage(`Paid with ${method.label} — welcome to NutriAI Premium (${plan} plan)!`);
      setPaymentVisible(false);
    } finally {
      setPurchasing(false);
    }
  }

  async function cancelSubscription() {
    if (canceling) return;
    setCanceling(true);
    setSubMessage('');
    try {
      const payload = await api.cancelSubscription();
      await setPremiumUser(false);
      setSubscription(payload.subscription);
      setSubMessage('Your subscription has been canceled. You have returned to the Free plan.');
    } catch {
      setSubMessage('Cancellation failed. Please try again.');
    } finally {
      setCanceling(false);
    }
  }

  function handleMenuPress(key: string) {
    if (key === 'recipes') {
      setRecipesModalVisible(true);
    } else if (key === 'groups') {
      router.push({ pathname: '/community', params: { tab: 'friends' } });
    } else if (key === 'points') {
      router.push('/streak');
    }
  }

  const isPremium = subscription?.plan === 'monthly' || subscription?.plan === 'yearly';
  const firstName = (user?.name ?? 'there').split(' ')[0];

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 200 * scale }}>
        <View style={topRow(scale)}>
          <Pressable onPress={() => setSettingsVisible(true)} style={gearButton(scale)}>
            <GearIcon size={22 * scale} color={NutriColors.textDim} />
          </Pressable>
          <Pressable onPress={signOut} style={logoutButton(scale)}>
            <Text style={logoutText(scale)}>Log out</Text>
          </Pressable>
        </View>

        <View style={profileHead}>
          <View>
            <View style={avatar(scale)}>
              <Text style={avatarText(scale)}>{(firstName[0] || 'U').toUpperCase()}</Text>
            </View>
            <View style={verifiedWrap(scale)}>
              <VerifiedIcon size={22 * scale} />
            </View>
          </View>
          <Text style={name(scale)}>{user?.name ?? '—'}</Text>
          <Text style={handle(scale)}>{user?.email ?? ''}</Text>
        </View>

        <View style={statsRow(scale)}>
          <StatCell value={`${stats?.streak ?? 0}`} label="Day Streak" scale={scale} />
          <StatDivider scale={scale} />
          <StatCell value={`${stats?.recipes ?? 0}`} label="Recipes" scale={scale} />
          <StatDivider scale={scale} />
          <StatCell value={formatPoints(stats?.points ?? 0)} label="Points" scale={scale} />
        </View>

        <View style={sectionHead(scale)}>
          <Text style={sectionTitle(scale)}>{'Body & Health'}</Text>
          <Pressable style={editChip(scale)} onPress={openBodyEditor}>
            <Text style={editChipText(scale)}>{body ? 'Edit' : 'Check BMI'}</Text>
          </Pressable>
        </View>
        <BodyHealthCard body={body} analysis={analysis} onCheck={openBodyEditor} />

        <View style={sectionHead(scale)}>
          <Text style={sectionTitle(scale)}>Nutrition Goals</Text>
          <Pressable style={editChip(scale)} onPress={openGoalsEditor}>
            <Text style={editChipText(scale)}>Edit</Text>
          </Pressable>
        </View>
        {goals ? (
          <View style={goalsGrid(scale)}>
            <GoalCard Icon={FlameTileIcon} value={`${goals.calories.toLocaleString('en-US')} kcal`} label="Daily Calories" scale={scale} />
            <GoalCard Icon={ProteinIcon} value={`${goals.protein} g`} label="Protein" scale={scale} />
            <GoalCard Icon={CarbsIcon} value={`${goals.carbs} g`} label="Carbs" scale={scale} />
            <GoalCard Icon={FatIcon} value={`${goals.fat} g`} label="Fats" scale={scale} />
          </View>
        ) : null}

        <View style={sectionHead(scale)}>
          <Text style={sectionTitle(scale)}>Subscription</Text>
          <View style={isPremium ? premiumChip(scale) : freeChip(scale)}>
            <Text style={isPremium ? premiumChipText(scale) : freeChipText(scale)}>
              {isPremium ? 'Premium' : 'Free plan'}
            </Text>
          </View>
        </View>

        {subMessage ? (
          <View style={subBanner(scale)}>
            <CheckCircleIcon size={18 * scale} circleColor={NutriColors.green} />
            <Text style={subBannerText(scale)}>{subMessage}</Text>
          </View>
        ) : null}

        <View style={premiumCard(scale)}>
          <LinearGradient
            colors={['#F7EBDD', '#EFDCC3']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={premiumGradient(scale)}>
            <View style={crownWrap(scale)}>
              <CrownIcon size={26 * scale} />
            </View>
            <Text style={premiumTitle(scale)}>NutriAI Premium</Text>
            <Text style={premiumBody(scale)}>
              Unlimited AI scans, personal meal plans and exclusive chef recipes.
            </Text>

            {isPremium ? (
              <>
                <Text style={premiumActiveText(scale)}>
                  Thanks for supporting NutriAI! Your {subscription?.plan} plan renews on{' '}
                  {subscription?.renewsAt ? new Date(subscription.renewsAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}.
                </Text>
                <Pressable
                  onPress={cancelSubscription}
                  disabled={canceling}
                  style={cancelButton(scale)}>
                  <Text style={cancelButtonText(scale)}>
                    {canceling ? 'Canceling…' : 'Cancel Subscription'}
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <View style={planRow(scale)}>
                  <PlanCard
                    active={plan === 'monthly'}
                    onPress={() => setPlan('monthly')}
                    name="Monthly"
                    price={PLAN_PRICES.monthly}
                    caption="per month"
                    badge="Clever Choice"
                    scale={scale}
                  />
                  <PlanCard
                    active={plan === 'yearly'}
                    onPress={() => setPlan('yearly')}
                    name="Yearly"
                    price={PLAN_PRICES.yearly}
                    caption="save 17%"
                    badge="Smart Choice"
                    scale={scale}
                  />
                </View>

                <LinearGradient
                  colors={['#D6B28C', '#986B49']}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={upgradeButton(scale)}>
                  <Pressable onPress={openPaymentSheet} style={upgradePress}>
                    <Text style={upgradeText(scale)}>Upgrade to Premium</Text>
                  </Pressable>
                </LinearGradient>
                <Text style={restoreText(scale)}>Cards, Apple Pay, Google Pay, PayPal, UPI &amp; more</Text>
              </>
            )}
          </LinearGradient>
        </View>

        <View style={menuCard(scale)}>
          {MENU_ROWS.map((row, index) => (
            <Pressable
              key={row.key}
              onPress={() => handleMenuPress(row.key)}
              style={menuRow(scale, index === MENU_ROWS.length - 1)}>
              <View style={menuIconWrap(scale)}>{row.icon}</View>
              <Text style={menuLabel(scale)}>{row.label}</Text>
              <Text style={menuValue(scale)}>{menuValueFor(row.key, stats)}</Text>
              <ChevronRightIcon size={18 * scale} color={NutriColors.textFaint} />
            </Pressable>
          ))}
        </View>

        <Pressable onPress={() => setSettingsVisible(true)} style={settingsRow(scale)}>
          <View style={menuIconWrap(scale)}>
            <GearIcon size={21 * scale} color={NutriColors.textDim} />
          </View>
          <Text style={menuLabel(scale)}>Settings</Text>
          <ChevronRightIcon size={18 * scale} color={NutriColors.textFaint} />
        </Pressable>
      </ScrollView>

      {/* Goals Editor Modal */}
      <Modal
        visible={goalsVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setGoalsVisible(false)}>
        <View style={modalBackdrop}>
          <Pressable style={styles.modalDismiss} onPress={() => setGoalsVisible(false)} />
          <View style={sheet(scale)}>
            <Text style={sheetTitle(scale)}>Nutrition Goals</Text>
            {(
              [
                ['calories', 'Daily calories (kcal)'],
                ['protein', 'Protein (g)'],
                ['carbs', 'Carbs (g)'],
                ['fat', 'Fats (g)'],
              ] as const
            ).map(([key, label]) => (
              <View key={key}>
                <Text style={sheetLabel(scale)}>{label}</Text>
                <TextInput
                  style={sheetInput(scale)}
                  keyboardType="number-pad"
                  value={goalDraft[key]}
                  onChangeText={(value) => setGoalDraft((draft) => ({ ...draft, [key]: value }))}
                />
              </View>
            ))}
            <Pressable onPress={saveGoals} disabled={savingGoals} style={sheetButton(scale)}>
              <Text style={sheetButtonText(scale)}>{savingGoals ? 'Saving…' : 'Save Goals'}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Body Details Modal */}
      <Modal
        visible={bodyVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setBodyVisible(false)}>
        {/* Lifts the sheet above the keyboard on iOS so the fields and the save button stay reachable. */}
        <KeyboardAvoidingView style={modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={styles.modalDismiss} onPress={() => setBodyVisible(false)} />
          <View style={sheet(scale)}>
            <Text style={sheetTitle(scale)}>Check your BMI</Text>
            <Text style={sheetHint(scale)}>
              Enter your age, height and weight. We calculate your BMI and check whether your nutrition is deficient,
              sufficient or balanced for your body.
            </Text>

            <Text style={sheetLabel(scale)}>Age (years)</Text>
            <TextInput
              style={sheetInput(scale)}
              keyboardType="number-pad"
              placeholder="e.g. 22"
              placeholderTextColor={NutriColors.textFaint}
              value={bodyDraft.age}
              onChangeText={(value) => setBodyDraft((draft) => ({ ...draft, age: value }))}
            />

            <Text style={sheetLabel(scale)}>Height</Text>
            <View style={unitToggle(scale)}>
              {(
                [
                  ['cm', 'Centimetres'],
                  ['ftin', 'Feet + inches'],
                ] as const
              ).map(([unit, label]) => (
                <Pressable key={unit} onPress={() => changeHeightUnit(unit)} style={unitOption(scale, heightUnit === unit)}>
                  <Text style={unitOptionText(scale, heightUnit === unit)}>{label}</Text>
                </Pressable>
              ))}
            </View>
            {heightUnit === 'cm' ? (
              <TextInput
                style={[sheetInput(scale), { marginTop: 8 * scale }]}
                keyboardType="number-pad"
                placeholder="e.g. 172"
                placeholderTextColor={NutriColors.textFaint}
                value={bodyDraft.heightCm}
                onChangeText={(value) => setBodyDraft((draft) => ({ ...draft, heightCm: value }))}
              />
            ) : (
              <View style={[sheetRow(scale), { marginTop: 8 * scale }]}>
                <TextInput
                  style={[sheetInput(scale), sheetHalf()]}
                  keyboardType="number-pad"
                  placeholder="Feet, e.g. 5"
                  placeholderTextColor={NutriColors.textFaint}
                  value={bodyDraft.heightFt}
                  onChangeText={(value) => setBodyDraft((draft) => ({ ...draft, heightFt: value }))}
                />
                <TextInput
                  style={[sheetInput(scale), sheetHalf()]}
                  keyboardType="number-pad"
                  placeholder="Inches, e.g. 8"
                  placeholderTextColor={NutriColors.textFaint}
                  value={bodyDraft.heightIn}
                  onChangeText={(value) => setBodyDraft((draft) => ({ ...draft, heightIn: value }))}
                />
              </View>
            )}

            <Text style={sheetLabel(scale)}>Weight (kg)</Text>
            <TextInput
              style={sheetInput(scale)}
              keyboardType="decimal-pad"
              placeholder="e.g. 68"
              placeholderTextColor={NutriColors.textFaint}
              value={bodyDraft.weightKg}
              onChangeText={(value) => setBodyDraft((draft) => ({ ...draft, weightKg: value }))}
            />

            {bodyError ? <Text style={sheetError(scale)}>{bodyError}</Text> : null}
            <Pressable onPress={saveBody} disabled={savingBody} style={sheetButton(scale)}>
              <Text style={sheetButtonText(scale)}>{savingBody ? 'Checking…' : 'Check my BMI'}</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Settings Modal */}
      <Modal
        visible={settingsVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setSettingsVisible(false)}>
        <View style={modalBackdrop}>
          <Pressable style={styles.modalDismiss} onPress={() => setSettingsVisible(false)} />
          <View style={sheet(scale)}>
            <View style={settingsHeader(scale)}>
              <Text style={sheetTitle(scale)}>App Settings</Text>
              <Pressable onPress={() => setSettingsVisible(false)}>
                <CloseIcon size={20 * scale} color="#27221E" />
              </Pressable>
            </View>

            <View style={settingsItem(scale)}>
              <Text style={settingsItemLabel(scale)}>Application</Text>
              <Text style={settingsItemValue(scale)}>RecPai 2.0 (NutriAI)</Text>
            </View>
            <View style={settingsItem(scale)}>
              <Text style={settingsItemLabel(scale)}>Account</Text>
              <Text style={settingsItemValue(scale)}>{user?.name} ({user?.email})</Text>
            </View>
            <View style={settingsItem(scale)}>
              <Text style={settingsItemLabel(scale)}>Backend Mode</Text>
              <Text style={settingsItemValue(scale)}>Dual Mode (MongoDB + Embedded)</Text>
            </View>
            <View style={settingsItem(scale)}>
              <Text style={settingsItemLabel(scale)}>AI Engine</Text>
              <Text style={settingsItemValue(scale)}>Gemini 2.5 Flash + Resilient Fallback</Text>
            </View>

            <Text style={settingsSectionLabel(scale)}>Information &amp; Support</Text>
            {SETTINGS_INFO_ROWS.map((row) => (
              <Pressable
                key={row.key}
                onPress={() => setInfoVisible(row.key)}
                style={settingsLinkRow(scale)}>
                <View style={settingsLinkIconWrap(scale)}>{row.icon}</View>
                <Text style={settingsLinkLabel(scale)}>{row.label}</Text>
                <ChevronRightIcon size={17 * scale} color={NutriColors.textFaint} />
              </Pressable>
            ))}

            <Pressable
              onPress={() => {
                setSettingsVisible(false);
                signOut();
              }}
              style={settingsLogoutBtn(scale)}>
              <Text style={settingsLogoutText(scale)}>Sign Out</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Saved Recipes History Modal */}
      <Modal
        visible={recipesModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setRecipesModalVisible(false)}>
        <View style={modalBackdrop}>
          <Pressable style={styles.modalDismiss} onPress={() => setRecipesModalVisible(false)} />
          <View style={[sheet(scale), { maxHeight: '82%' }]}>
            <View style={settingsHeader(scale)}>
              <View>
                <Text style={sheetTitle(scale)}>Recipe History</Text>
                <Text style={sheetSubtitle(scale)}>
                  {myRecipes.length} {myRecipes.length === 1 ? 'saved recipe' : 'saved recipes'}
                </Text>
              </View>
              <Pressable onPress={() => setRecipesModalVisible(false)} style={modalCloseBtn(scale)}>
                <CloseIcon size={20 * scale} color="#27221E" />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 * scale, marginTop: 12 * scale }}>
              {myRecipes.map((r) => (
                <Pressable
                  key={r._id || r.id}
                  onPress={() => {
                    setRecipesModalVisible(false);
                    router.push({
                      pathname: '/recipe/[id]',
                      params: { id: r._id || r.id || '' },
                    });
                  }}
                  style={recipeHistoryItem(scale)}>
                  {r.imageUrl ? (
                    <Image source={{ uri: r.imageUrl }} style={recipeHistoryThumb(scale)} contentFit="cover" />
                  ) : (
                    <View style={[recipeHistoryThumb(scale), recipeHistoryPlaceholder(scale)]}>
                      <SparkleIcon size={20 * scale} color={NutriColors.primaryDeep} />
                    </View>
                  )}
                  <View style={{ flex: 1, marginLeft: 12 * scale }}>
                    <Text style={recipeHistoryTitle(scale)} numberOfLines={1}>
                      {r.title}
                    </Text>
                    <Text style={recipeHistoryMeta(scale)}>
                      {r.cuisine} • {r.prepTimeMinutes} min • {r.servings} {r.servings === 1 ? 'portion' : 'portions'}
                    </Text>
                  </View>
                  <Text style={recipeHistoryKcal(scale)}>{r.nutrition?.calories || 0} kcal</Text>
                </Pressable>
              ))}

              {myRecipes.length === 0 ? (
                <View style={emptyRecipesWrap(scale)}>
                  <SparkleIcon size={36 * scale} color={NutriColors.primaryDeep} />
                  <Text style={emptyRecipesTitle(scale)}>No saved recipes yet</Text>
                  <Text style={emptyRecipesBody(scale)}>
                    Scan food or ingredients to generate custom recipes with nutrition facts and scalable servings.
                  </Text>
                  <Pressable
                    onPress={() => {
                      setRecipesModalVisible(false);
                      router.push('/scan');
                    }}
                    style={emptyRecipesBtn(scale)}>
                    <LinearGradient
                      colors={['#D6B28C', '#986B49']}
                      start={{ x: 0, y: 0.5 }}
                      end={{ x: 1, y: 0.5 }}
                      style={emptyRecipesGradient(scale)}>
                      <Text style={emptyRecipesBtnText(scale)}>Scan Food Now</Text>
                    </LinearGradient>
                  </Pressable>
                </View>
               ) : null}
             </ScrollView>
           </View>
         </View>
       </Modal>

      {/* Help / Privacy / About / Contact Sheet */}
      <Modal
        visible={infoVisible !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setInfoVisible(null)}>
        <View style={modalBackdrop}>
          <Pressable style={styles.modalDismiss} onPress={() => setInfoVisible(null)} />
          <View style={[sheet(scale), { maxHeight: '82%' }]}>
            <View style={settingsHeader(scale)}>
              <Text style={sheetTitle(scale)}>
                {infoVisible ? INFO_SHEETS[infoVisible].title : ''}
              </Text>
              <Pressable onPress={() => setInfoVisible(null)} style={modalCloseBtn(scale)}>
                <CloseIcon size={20 * scale} color="#27221E" />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 460 * scale }}>
              {infoVisible
                ? INFO_SHEETS[infoVisible].blocks.map((block, index) => (
                    <View key={`${infoVisible}-${index}`} style={infoBlock(scale)}>
                      {block.heading ? (
                        <Text style={infoHeading(scale)}>{block.heading}</Text>
                      ) : null}
                      <Text style={infoBody(scale)}>{block.body}</Text>
                    </View>
                  ))
                : null}

              {infoVisible === 'contact' ? (
                <Pressable
                  onPress={() => Linking.openURL('mailto:support@nutriai.app?subject=NutriAI%20Support')}
                  style={contactMailBtn(scale)}>
                  <MailIcon size={20 * scale} color="#27221E" />
                  <Text style={contactMailText(scale)}>Email Support</Text>
                </Pressable>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Payment Method Sheet */}
      <Modal
        visible={paymentVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setPaymentVisible(false)}>
        <View style={modalBackdrop}>
          <Pressable style={styles.modalDismiss} onPress={() => setPaymentVisible(false)} />
          <View style={[sheet(scale), { maxHeight: '86%' }]}>
            <View style={settingsHeader(scale)}>
              <View>
                <Text style={sheetTitle(scale)}>Payment Method</Text>
                <Text style={sheetSubtitle(scale)}>
                  NutriAI Premium ({plan}) — {PLAN_PRICES[plan]}
                </Text>
              </View>
              <Pressable onPress={() => setPaymentVisible(false)} style={modalCloseBtn(scale)}>
                <CloseIcon size={20 * scale} color="#27221E" />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 400 * scale }}>
              {(['international', 'national'] as PaymentRegion[]).map((region) => (
                <View key={region}>
                  <Text style={paySectionLabel(scale)}>{PAYMENT_REGION_LABELS[region]}</Text>
                  {PAYMENT_METHODS.filter((method) => method.region === region).map((method) => {
                    const selected = paymentMethodId === method.id;
                    return (
                      <Pressable
                        key={method.id}
                        onPress={() => setPaymentMethodId(method.id)}
                        style={payMethodRow(selected, scale)}>
                        <View style={payMethodIconWrap(selected, scale)}>
                          <CardIcon size={18 * scale} color={selected ? '#986B49' : NutriColors.textDim} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={payMethodLabel(scale, selected)}>{method.label}</Text>
                          <Text style={payMethodDetail(scale)}>{method.detail}</Text>
                        </View>
                        <View style={payMethodCheck(selected, scale)}>
                          {selected ? <CheckIcon size={12 * scale} color="#27221E" /> : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </ScrollView>

            <Pressable
              onPress={confirmPurchase}
              disabled={!paymentMethodId || purchasing}
              style={payButton(!!paymentMethodId && !purchasing, scale)}>
              <Text style={payButtonText(scale)}>
                {purchasing
                  ? 'Processing…'
                  : paymentMethodId
                    ? `Pay ${PLAN_PRICES[plan]} with ${paymentMethodById(paymentMethodId)?.label}`
                    : 'Select a payment method'}
              </Text>
            </Pressable>
            <Text style={payNote(scale)}>
              Payments are processed securely. Cancel anytime from your subscription settings.
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function menuValueFor(key: string, stats: UserStats | null): string {
  if (!stats) return '';
  if (key === 'recipes') return String(stats.recipes);
  if (key === 'groups') return String(stats.groups);
  if (key === 'points') return formatPoints(stats.points);
  return '';
}

function formatPoints(points: number): string {
  return points >= 1000 ? `${(points / 1000).toFixed(1)}k` : String(points);
}

function GoalCard({
  Icon,
  value,
  label,
  scale,
}: {
  Icon: (props: { size: number }) => React.ReactElement;
  value: string;
  label: string;
  scale: number;
}) {
  return (
    <View style={goalCard(scale)}>
      <Icon size={22 * scale} />
      <Text style={goalValue(scale)}>{value}</Text>
      <Text style={goalLabel(scale)}>{label}</Text>
    </View>
  );
}

function StatCell({ value, label, scale }: { value: string; label: string; scale: number }) {
  return (
    <View style={statCell}>
      <Text style={statValue(scale)}>{value}</Text>
      <Text style={statLabel(scale)}>{label}</Text>
    </View>
  );
}

function PlanCard({
  active,
  onPress,
  name,
  price,
  caption,
  badge,
  scale,
}: {
  active: boolean;
  onPress: () => void;
  name: string;
  price: string;
  caption: string;
  badge?: string;
  scale: number;
}) {
  return (
    <Pressable onPress={onPress} style={planCard(active, scale)}>
      {badge ? (
        <View style={planBadge(scale)}>
          <Text style={planBadgeText(scale)}>{badge}</Text>
        </View>
      ) : null}
      <Text style={planName(scale)}>{name}</Text>
      <Text style={planPrice(scale)}>{price}</Text>
      <Text style={planCaption(scale)}>{caption}</Text>
      <View style={planCheck(active, scale)}>
        {active ? <CheckIcon size={12 * scale} color="#27221E" /> : null}
      </View>
    </Pressable>
  );
}

function StatDivider({ scale }: { scale: number }) {
  return <View style={statDivider(scale)} />;
}

const modalBackdrop: ViewStyle = {
  flex: 1,
  backgroundColor: 'rgba(39, 34, 30, 0.72)',
  justifyContent: 'flex-end',
};

const styles = {
  root: {
    flex: 1,
    backgroundColor: NutriColors.bg,
  } as ViewStyle,
  modalDismiss: {
    flex: 1,
  } as ViewStyle,
};

const topRow = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  paddingHorizontal: 26 * scale,
  marginTop: 18 * scale,
});

const gearButton = (scale: number): ViewStyle => ({
  width: 44 * scale,
  height: 44 * scale,
  borderRadius: 15 * scale,
  backgroundColor: NutriColors.card,
  borderWidth: 1,
  borderColor: NutriColors.borderMuted,
  alignItems: 'center',
  justifyContent: 'center',
});

const logoutButton = (scale: number): ViewStyle => ({
  paddingHorizontal: 16 * scale,
  paddingVertical: 10 * scale,
  borderRadius: 14 * scale,
  backgroundColor: 'rgba(183, 111, 96, 0.12)',
  borderWidth: 1,
  borderColor: 'rgba(183, 111, 96, 0.35)',
});

const logoutText = (scale: number): TextStyle => ({
  color: '#B76F60',
  fontSize: 13.5 * scale,
  fontWeight: '700',
});

const profileHead: ViewStyle = {
  alignItems: 'center',
  marginTop: 18,
};

const avatar = (scale: number): ViewStyle => ({
  width: 106 * scale,
  height: 106 * scale,
  borderRadius: 53 * scale,
  backgroundColor: 'rgba(201, 155, 112, 0.16)',
  borderWidth: 3 * scale,
  borderColor: NutriColors.purple,
  alignItems: 'center',
  justifyContent: 'center',
});

const avatarText = (scale: number): TextStyle => ({
  color: '#986B49',
  fontSize: 42 * scale,
  fontWeight: '800',
});

const verifiedWrap = (scale: number): ViewStyle => ({
  position: 'absolute',
  bottom: 2 * scale,
  right: 2 * scale,
});

const name = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 24 * scale,
  fontWeight: '800',
  marginTop: 14 * scale,
  letterSpacing: -0.3,
});

const handle = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 14 * scale,
  marginTop: 3 * scale,
});

const statsRow = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginHorizontal: 26 * scale,
  marginTop: 26 * scale,
  paddingVertical: 18 * scale,
  paddingHorizontal: 20 * scale,
  borderRadius: 22 * scale,
  backgroundColor: NutriColors.card,
  borderWidth: 1,
  borderColor: NutriColors.borderMuted,
});

const statCell: ViewStyle = {
  flex: 1,
  alignItems: 'center',
};

const statValue = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 20 * scale,
  fontWeight: '800',
});

const statLabel = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 12.5 * scale,
  marginTop: 3 * scale,
});

const statDivider = (scale: number): ViewStyle => ({
  width: 1,
  height: 28 * scale,
  backgroundColor: NutriColors.divider,
});

const sectionHead = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginTop: 30 * scale,
  paddingHorizontal: 26 * scale,
  marginBottom: 14 * scale,
});

const sectionTitle = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 20 * scale,
  fontWeight: '700',
});

const editChip = (scale: number): ViewStyle => ({
  paddingHorizontal: 14 * scale,
  paddingVertical: 7 * scale,
  borderRadius: 11 * scale,
  backgroundColor: 'rgba(201, 155, 112, 0.14)',
  borderWidth: 1,
  borderColor: 'rgba(201, 155, 112, 0.45)',
});

const editChipText = (scale: number): TextStyle => ({
  color: '#986B49',
  fontSize: 13 * scale,
  fontWeight: '700',
});

const goalsGrid = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: 12 * scale,
  paddingHorizontal: 26 * scale,
});

const goalCard = (scale: number): ViewStyle => ({
  width: '47%',
  alignItems: 'center',
  paddingVertical: 18 * scale,
  borderRadius: 18 * scale,
  backgroundColor: NutriColors.card,
  borderWidth: 1,
  borderColor: NutriColors.borderMuted,
});

const goalValue = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 17 * scale,
  fontWeight: '700',
  marginTop: 10 * scale,
});

const goalLabel = (scale: number): TextStyle => ({
  color: NutriColors.textFaint,
  fontSize: 12.5 * scale,
  marginTop: 3,
});

const freeChip = (scale: number): ViewStyle => ({
  paddingHorizontal: 12 * scale,
  paddingVertical: 6 * scale,
  borderRadius: 10 * scale,
  backgroundColor: NutriColors.track,
  borderWidth: 1,
  borderColor: NutriColors.borderMuted,
});

const freeChipText = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 12.5 * scale,
  fontWeight: '700',
});

const premiumChip = (scale: number): ViewStyle => ({
  paddingHorizontal: 12 * scale,
  paddingVertical: 6 * scale,
  borderRadius: 10 * scale,
  backgroundColor: 'rgba(198, 140, 85, 0.14)',
  borderWidth: 1,
  borderColor: 'rgba(198, 140, 85, 0.5)',
});

const premiumChipText = (scale: number): TextStyle => ({
  color: '#C68C55',
  fontSize: 12.5 * scale,
  fontWeight: '700',
});

const subBanner = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 10 * scale,
  marginHorizontal: 26 * scale,
  marginBottom: 12 * scale,
  padding: 12 * scale,
  borderRadius: 14 * scale,
  backgroundColor: 'rgba(120, 139, 104, 0.12)',
  borderWidth: 1,
  borderColor: 'rgba(120, 139, 104, 0.4)',
});

const subBannerText = (scale: number): TextStyle => ({
  color: NutriColors.green,
  fontSize: 13 * scale,
  fontWeight: '600',
  flex: 1,
});

const premiumCard = (scale: number): ViewStyle => ({
  marginHorizontal: 26 * scale,
  borderRadius: 22 * scale,
  borderWidth: 1,
  borderColor: 'rgba(201, 155, 112, 0.5)',
  overflow: 'hidden',
});

const premiumGradient = (scale: number): ViewStyle => ({
  alignItems: 'center',
  padding: 20 * scale,
});

const crownWrap = (scale: number): ViewStyle => ({
  width: 54 * scale,
  height: 54 * scale,
  borderRadius: 18 * scale,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: 'rgba(198, 140, 85, 0.14)',
});

const premiumTitle = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 19 * scale,
  fontWeight: '700',
  marginTop: 12 * scale,
});

const premiumBody = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 13.5 * scale,
  lineHeight: 20 * scale,
  textAlign: 'center',
  marginTop: 6 * scale,
});

const premiumActiveText = (scale: number): TextStyle => ({
  color: '#C68C55',
  fontSize: 13.5 * scale,
  lineHeight: 20 * scale,
  textAlign: 'center',
  marginTop: 16 * scale,
});

const cancelButton = (scale: number): ViewStyle => ({
  marginTop: 16 * scale,
  paddingHorizontal: 20 * scale,
  paddingVertical: 11 * scale,
  borderRadius: 13 * scale,
  backgroundColor: 'rgba(39, 34, 30, 0.07)',
  borderWidth: 1,
  borderColor: 'rgba(39, 34, 30, 0.16)',
});

const cancelButtonText = (scale: number): TextStyle => ({
  color: '#786B5E',
  fontSize: 13.5 * scale,
  fontWeight: '600',
});

const planRow = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  gap: 12 * scale,
  alignSelf: 'stretch',
  marginTop: 18 * scale,
});

const planCard = (active: boolean, scale: number): ViewStyle => ({
  flex: 1,
  alignItems: 'center',
  paddingVertical: 16 * scale,
  borderRadius: 16 * scale,
  backgroundColor: active ? 'rgba(201, 155, 112, 0.14)' : 'rgba(220, 195, 168, 0.45)',
  borderWidth: 1.5,
  borderColor: active ? NutriColors.purple : NutriColors.borderMuted,
});

const planBadge = (scale: number): ViewStyle => ({
  position: 'absolute',
  top: -10 * scale,
  right: 10 * scale,
  paddingHorizontal: 9 * scale,
  paddingVertical: 3 * scale,
  borderRadius: 7 * scale,
  backgroundColor: NutriColors.amber,
});

const planBadgeText = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 10 * scale,
  fontWeight: '800',
});

const planName = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 13 * scale,
  fontWeight: '600',
});

const planPrice = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 20 * scale,
  fontWeight: '800',
  marginTop: 7 * scale,
});

const planCaption = (scale: number): TextStyle => ({
  color: NutriColors.textFaint,
  fontSize: 11.5 * scale,
  marginTop: 3,
});

const planCheck = (active: boolean, scale: number): ViewStyle => ({
  width: 18 * scale,
  height: 18 * scale,
  borderRadius: 9 * scale,
  alignItems: 'center',
  justifyContent: 'center',
  marginTop: 10 * scale,
  borderWidth: 1.5,
  borderColor: active ? NutriColors.purple : NutriColors.borderMuted,
  backgroundColor: active ? NutriColors.purple : 'transparent',
});

const upgradeButton = (scale: number): ViewStyle => ({
  alignSelf: 'stretch',
  height: 56 * scale,
  borderRadius: 17 * scale,
  marginTop: 18 * scale,
  overflow: 'hidden',
  borderWidth: 1,
  borderColor: 'rgba(152, 107, 73, 0.35)',
});

const upgradePress: ViewStyle = {
  flex: 1,
  alignItems: 'center',
  justifyContent: 'center',
};

const upgradeText = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 16.5 * scale,
  fontWeight: '700',
});

const restoreText = (scale: number): TextStyle => ({
  color: NutriColors.textFaint,
  fontSize: 13 * scale,
  marginTop: 12 * scale,
});

const menuCard = (scale: number): ViewStyle => ({
  marginHorizontal: 26 * scale,
  marginTop: 28 * scale,
  borderRadius: 20 * scale,
  backgroundColor: NutriColors.card,
  borderWidth: 1,
  borderColor: NutriColors.borderMuted,
  overflow: 'hidden',
});

const menuRow = (scale: number, last: boolean): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 14 * scale,
  paddingHorizontal: 18 * scale,
  paddingVertical: 16 * scale,
  borderBottomWidth: last ? 0 : 1,
  borderBottomColor: NutriColors.divider,
});

const menuIconWrap = (scale: number): ViewStyle => ({
  width: 38 * scale,
  height: 38 * scale,
  borderRadius: 12 * scale,
  backgroundColor: 'rgba(201, 155, 112, 0.14)',
  alignItems: 'center',
  justifyContent: 'center',
});

const menuLabel = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 15.5 * scale,
  fontWeight: '600',
  flex: 1,
});

const menuValue = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 14 * scale,
  fontWeight: '700',
  marginRight: 6 * scale,
});

const settingsRow = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 14 * scale,
  marginHorizontal: 26 * scale,
  marginTop: 14 * scale,
  paddingHorizontal: 18 * scale,
  paddingVertical: 16 * scale,
  borderRadius: 20 * scale,
  backgroundColor: NutriColors.card,
  borderWidth: 1,
  borderColor: NutriColors.borderMuted,
});

const sheet = (scale: number): ViewStyle => ({
  backgroundColor: NutriColors.card,
  borderTopWidth: 1.3,
  borderLeftWidth: 1.3,
  borderRightWidth: 1.3,
  borderColor: 'rgba(201, 155, 112, 0.45)',
  borderTopLeftRadius: 26 * scale,
  borderTopRightRadius: 26 * scale,
  paddingHorizontal: 22 * scale,
  paddingTop: 22 * scale,
  paddingBottom: 36 * scale,
});

const sheetTitle = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 20 * scale,
  fontWeight: '700',
});

const sheetHint = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 13 * scale,
  lineHeight: 18 * scale,
  marginTop: 6 * scale,
});

const sheetError = (scale: number): TextStyle => ({
  color: NutriColors.error,
  fontSize: 13 * scale,
  fontWeight: '600',
  marginTop: 12 * scale,
});

const sheetLabel = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 13.5 * scale,
  fontWeight: '600',
  marginTop: 14 * scale,
  marginBottom: 8 * scale,
});

const sheetInput = (scale: number): TextStyle => ({
  backgroundColor: NutriColors.input,
  borderRadius: 14 * scale,
  borderWidth: 1,
  borderColor: NutriColors.borderMuted,
  paddingHorizontal: 16 * scale,
  paddingVertical: 13 * scale,
  color: '#27221E',
  fontSize: 15.5 * scale,
});

const sheetButton = (scale: number): ViewStyle => ({
  marginTop: 22 * scale,
  height: 54 * scale,
  borderRadius: 16 * scale,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: NutriColors.purple,
});

const sheetButtonText = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 16 * scale,
  fontWeight: '700',
});

const sheetRow = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  gap: 10 * scale,
});

const sheetHalf = (): ViewStyle => ({
  flex: 1,
});

const unitToggle = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  gap: 4 * scale,
  padding: 4 * scale,
  borderRadius: 14 * scale,
  borderWidth: 1,
  borderColor: NutriColors.borderMuted,
  backgroundColor: NutriColors.input,
});

const unitOption = (scale: number, active: boolean): ViewStyle => ({
  flex: 1,
  alignItems: 'center',
  justifyContent: 'center',
  paddingVertical: 10 * scale,
  borderRadius: 11 * scale,
  backgroundColor: active ? NutriColors.purple : 'transparent',
});

const unitOptionText = (scale: number, active: boolean): TextStyle => ({
  color: active ? '#FFFFFF' : NutriColors.textDim,
  fontSize: 13.5 * scale,
  fontWeight: '700',
});

const settingsHeader = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 16 * scale,
});

const settingsItem = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  paddingVertical: 12 * scale,
  borderBottomWidth: 1,
  borderBottomColor: NutriColors.divider,
});

const settingsItemLabel = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 14 * scale,
});

const settingsItemValue = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 14 * scale,
  fontWeight: '600',
  maxWidth: 200 * scale,
  textAlign: 'right',
});

const settingsLogoutBtn = (scale: number): ViewStyle => ({
  marginTop: 22 * scale,
  height: 50 * scale,
  borderRadius: 14 * scale,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: 'rgba(183, 111, 96, 0.16)',
  borderWidth: 1,
  borderColor: 'rgba(183, 111, 96, 0.4)',
});

const settingsLogoutText = (scale: number): TextStyle => ({
  color: '#B76F60',
  fontSize: 15 * scale,
  fontWeight: '700',
});

const sheetSubtitle = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 13 * scale,
  marginTop: 2 * scale,
});

const modalCloseBtn = (scale: number): ViewStyle => ({
  width: 36 * scale,
  height: 36 * scale,
  borderRadius: 18 * scale,
  backgroundColor: 'rgba(39, 34, 30, 0.07)',
  alignItems: 'center',
  justifyContent: 'center',
});

const recipeHistoryItem = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  paddingVertical: 12 * scale,
  paddingHorizontal: 12 * scale,
  borderRadius: 16 * scale,
  backgroundColor: 'rgba(39, 34, 30, 0.04)',
  marginBottom: 10 * scale,
  borderWidth: 1,
  borderColor: 'rgba(39, 34, 30, 0.06)',
});

const recipeHistoryThumb = (scale: number): ImageStyle => ({
  width: 50 * scale,
  height: 50 * scale,
  borderRadius: 12 * scale,
});

const recipeHistoryPlaceholder = (scale: number): ViewStyle => ({
  backgroundColor: 'rgba(201, 155, 112, 0.15)',
  alignItems: 'center',
  justifyContent: 'center',
});

const recipeHistoryTitle = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 15 * scale,
  fontWeight: '700',
});

const recipeHistoryMeta = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 12.5 * scale,
  marginTop: 4 * scale,
});

const recipeHistoryKcal = (scale: number): TextStyle => ({
  color: '#986B49',
  fontSize: 14 * scale,
  fontWeight: '700',
  marginLeft: 8 * scale,
});

const emptyRecipesWrap = (scale: number): ViewStyle => ({
  alignItems: 'center',
  justifyContent: 'center',
  paddingVertical: 32 * scale,
  paddingHorizontal: 20 * scale,
});

const emptyRecipesTitle = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 17 * scale,
  fontWeight: '700',
  marginTop: 12 * scale,
});

const emptyRecipesBody = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 13.5 * scale,
  textAlign: 'center',
  marginTop: 6 * scale,
  lineHeight: 19 * scale,
});

const emptyRecipesBtn = (scale: number): ViewStyle => ({
  marginTop: 18 * scale,
  borderRadius: 15 * scale,
  overflow: 'hidden',
  width: '100%',
});

const emptyRecipesGradient = (scale: number): ViewStyle => ({
  height: 48 * scale,
  alignItems: 'center',
  justifyContent: 'center',
});

const emptyRecipesBtnText = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 15 * scale,
  fontWeight: '700',
});

const settingsSectionLabel = (scale: number): TextStyle => ({
  color: NutriColors.textFaint,
  fontSize: 12.5 * scale,
  fontWeight: '700',
  letterSpacing: 0.6,
  textTransform: 'uppercase',
  marginTop: 18 * scale,
  marginBottom: 6 * scale,
});

const settingsLinkRow = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12 * scale,
  paddingVertical: 11 * scale,
});

const settingsLinkIconWrap = (scale: number): ViewStyle => ({
  width: 36 * scale,
  height: 36 * scale,
  borderRadius: 11 * scale,
  backgroundColor: 'rgba(201, 155, 112, 0.14)',
  alignItems: 'center',
  justifyContent: 'center',
});

const settingsLinkLabel = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 15 * scale,
  fontWeight: '600',
  flex: 1,
});

const infoBlock = (scale: number): ViewStyle => ({
  marginBottom: 16 * scale,
});

const infoHeading = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 15 * scale,
  fontWeight: '700',
  marginBottom: 4 * scale,
});

const infoBody = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 13.5 * scale,
  lineHeight: 20 * scale,
});

const contactMailBtn = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 9 * scale,
  height: 50 * scale,
  borderRadius: 15 * scale,
  backgroundColor: NutriColors.purple,
  marginTop: 8 * scale,
  marginBottom: 20 * scale,
});

const contactMailText = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 15 * scale,
  fontWeight: '700',
});

const paySectionLabel = (scale: number): TextStyle => ({
  color: NutriColors.textFaint,
  fontSize: 12.5 * scale,
  fontWeight: '700',
  letterSpacing: 0.6,
  textTransform: 'uppercase',
  marginTop: 14 * scale,
  marginBottom: 8 * scale,
});

const payMethodRow = (selected: boolean, scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12 * scale,
  padding: 12 * scale,
  borderRadius: 15 * scale,
  backgroundColor: selected ? 'rgba(201, 155, 112, 0.12)' : 'rgba(39, 34, 30, 0.03)',
  borderWidth: 1.3,
  borderColor: selected ? NutriColors.purple : NutriColors.borderMuted,
  marginBottom: 8 * scale,
});

const payMethodIconWrap = (selected: boolean, scale: number): ViewStyle => ({
  width: 36 * scale,
  height: 36 * scale,
  borderRadius: 11 * scale,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: selected ? 'rgba(201, 155, 112, 0.25)' : 'rgba(201, 155, 112, 0.14)',
});

const payMethodLabel = (scale: number, selected: boolean): TextStyle => ({
  color: selected ? '#27221E' : '#786B5E',
  fontSize: 14.5 * scale,
  fontWeight: selected ? '700' : '600',
});

const payMethodDetail = (scale: number): TextStyle => ({
  color: NutriColors.textFaint,
  fontSize: 12 * scale,
  marginTop: 2 * scale,
});

const payMethodCheck = (selected: boolean, scale: number): ViewStyle => ({
  width: 20 * scale,
  height: 20 * scale,
  borderRadius: 10 * scale,
  alignItems: 'center',
  justifyContent: 'center',
  borderWidth: 1.5,
  borderColor: selected ? NutriColors.purple : NutriColors.borderMuted,
  backgroundColor: selected ? NutriColors.purple : 'transparent',
});

const payButton = (enabled: boolean, scale: number): ViewStyle => ({
  height: 54 * scale,
  borderRadius: 16 * scale,
  alignItems: 'center',
  justifyContent: 'center',
  marginTop: 16 * scale,
  backgroundColor: enabled ? NutriColors.purple : 'rgba(39, 34, 30, 0.06)',
});

const payButtonText = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 15.5 * scale,
  fontWeight: '700',
});

const payNote = (scale: number): TextStyle => ({
  color: NutriColors.textFaint,
  fontSize: 12 * scale,
  textAlign: 'center',
  lineHeight: 17 * scale,
  marginTop: 10 * scale,
  marginBottom: 8 * scale,
});
