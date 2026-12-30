import type { ReactNode } from 'react';
import { useCallback, useState } from 'react';
import {
  Image,
  Pressable,
  ActivityIndicator,
  ScrollView,
  Text,
  View,
  type ImageSourcePropType,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';

import { NutriColors } from '@/constants/nutri';
import { useAppFrame } from '@/hooks/use-app-frame';
import { MotivationCard, type StreakAction } from '@/components/streak/MotivationCard';
import { StreakHero } from '@/components/streak/StreakHero';
import {
  BookIcon,
  CheckCircleIcon,
  FlameTileIcon,
  TrophyIcon,
} from '@/components/icons';
import { api, type StreakPayload } from '@/lib/api';
import { isTodayDone, motivationLine, streakSuggestions } from '@/lib/streak-motivation';

type RewardCycle = 'weekly' | 'monthly';

type RewardItem = {
  key: string;
  title: string;
  requirement: string;
  reward: string;
};

/** Badge artwork from the achievement spec, keyed by streak days. */
const BADGE_IMAGES: Record<number, ImageSourcePropType> = {
  7: require('@/assets/images/badges/badge-7.jpeg'),
  30: require('@/assets/images/badges/badge-30.jpeg'),
  90: require('@/assets/images/badges/badge-90.jpeg'),
  180: require('@/assets/images/badges/badge-180.jpeg'),
  365: require('@/assets/images/badges/badge-365.jpeg'),
};

/** Exact reward values are still being finalized — treat as placeholders. */
const REWARD_CATALOG: Record<RewardCycle, RewardItem[]> = {
  weekly: [
    {
      key: 'week-consistency',
      title: 'Weekly Consistency',
      requirement: 'Cook or log a meal 5 days this week',
      reward: '+150 bonus points',
    },
    {
      key: 'week-weekend',
      title: 'Weekend Warrior',
      requirement: 'Log a meal on both Saturday and Sunday',
      reward: 'Exclusive “Weekend Warrior” badge',
    },
    {
      key: 'week-top-scanner',
      title: 'Top Scanner',
      requirement: 'Most food scans among your Friends & Family this week',
      reward: '1 week of Premium',
    },
  ],
  monthly: [
    {
      key: 'month-master',
      title: 'Month Master',
      requirement: 'Keep a 30-day logging streak',
      reward: '1 month of Premium free',
    },
    {
      key: 'month-protein',
      title: 'Protein Pro',
      requirement: 'Hit your daily protein goal 20 days this month',
      reward: '+500 bonus points',
    },
    {
      key: 'month-allrounder',
      title: 'Monthly All-Rounder',
      requirement: 'Stay within calories & macros on 15 days',
      reward: 'Exclusive chef recipe collection',
    },
  ],
};

export default function StreakScreen() {
  const { scale } = useAppFrame();
  const [data, setData] = useState<StreakPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [claimingDays, setClaimingDays] = useState<number | null>(null);
  const [claimSuccessMessage, setClaimSuccessMessage] = useState<string | null>(null);
  const [rewardCycle, setRewardCycle] = useState<RewardCycle>('weekly');
  const [committed, setCommitted] = useState(false);

  const fetchStreak = useCallback(() => {
    let active = true;
    setLoading(true);
    api
      .streak()
      .then((payload) => {
        if (active) setData(payload.streak);
      })
      .catch(() => {
        if (active) setData(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      const cancel = fetchStreak();
      return cancel;
    }, [fetchStreak])
  );

  async function handleClaim(days: number) {
    if (claimingDays !== null) return;
    setClaimingDays(days);
    try {
      const result = await api.claimMilestone(days);
      setData(result.streak);
      setClaimSuccessMessage(result.message);
      setTimeout(() => setClaimSuccessMessage(null), 4500);
    } catch {
      // ignore
    } finally {
      setClaimingDays(null);
    }
  }

  const streakStats = {
    currentStreak: data?.current ?? 0,
    longestStreak: data?.longest ?? 0,
    totalRecipesCooked: data?.totalRecipesCooked ?? 0,
  };
  const streakWeek = data?.week ?? [];
  const streakMilestones = data?.milestones ?? [];
  const daysToNextMilestone = data?.daysToNextMilestone ?? 0;

  const todayDone = isTodayDone(streakWeek);
  const nextMilestone = streakMilestones.find((milestone) => milestone.status === 'in-progress') ?? null;
  const suggestions = streakSuggestions({
    current: streakStats.currentStreak,
    todayDone,
    nextMilestone,
    daysToNextMilestone,
  });
  const motivation = motivationLine(streakStats.currentStreak, todayDone, committed);
  const action: StreakAction = todayDone
    ? {
        label: committed ? "YOU'RE COMMITTED" : "I'M COMMITTED",
        done: committed,
        onPress: () => setCommitted(true),
      }
    : { label: "LOG TODAY'S MEAL", onPress: () => router.push('/scan') };

  if (loading && !data) {
    return (
      <View style={[styles.root, loaderStyle]}>
        <ActivityIndicator size="large" color={NutriColors.primaryDeep} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 200 * scale }}>
        <Text style={title(scale)}>Your Streak</Text>
        <Text style={subtitle(scale)}>Consistency builds results!</Text>

        <StreakHero current={streakStats.currentStreak} week={streakWeek} todayDone={todayDone} />
        <MotivationCard message={motivation} suggestions={suggestions} action={action} />

        {claimSuccessMessage ? (
          <View style={[card(scale), claimBanner(scale)]}>
            <CheckCircleIcon size={24 * scale} circleColor={NutriColors.green} />
            <Text style={claimBannerText(scale)}>{claimSuccessMessage}</Text>
          </View>
        ) : null}

        <Text style={sectionTitle(scale)}>Milestones &amp; Rewards</Text>
        <Text style={ruleText(scale)}>
          A day counts only when you log a meal yourself. Miss a day and the streak starts again from zero.
        </Text>
        <View style={milestoneList(scale)}>
          {streakMilestones.map((milestone) => {
            const milestoneProgress =
              milestone.days > 0 ? Math.min(1, streakStats.currentStreak / milestone.days) : 0;
            return (
              <View key={milestone.name} style={[card(scale), milestoneCard(scale)]}>
                <View style={milestoneIcon(milestone.status, scale)}>
                  <Image
                    source={BADGE_IMAGES[milestone.days]}
                    resizeMode="cover"
                    style={badgeImage(milestone.status, scale)}
                  />
                </View>
                <View style={styles.milestoneText}>
                  <Text style={milestoneName(scale)}>
                    {`${milestone.days} days – ${milestone.name}`}
                  </Text>
                  {milestone.legendary ? (
                    <View style={legendaryChip(scale)}>
                      <Text style={legendaryChipText(scale)}>Legendary achievement</Text>
                    </View>
                  ) : null}
                  <Text style={milestoneReward(scale)}>{milestone.reward}</Text>
                  {milestone.status === 'in-progress' ? (
                    <View style={progressTrack(scale)}>
                      <LinearGradient
                        colors={['#D6B28C', '#986B49']}
                        start={{ x: 0, y: 0.5 }}
                        end={{ x: 1, y: 0.5 }}
                        style={progressFill(milestoneProgress)}
                      />
                    </View>
                  ) : null}
                </View>
              {milestone.status === 'completed' ? (
                milestone.claimed ? (
                  <View style={claimedBadge(scale)}>
                    <CheckCircleIcon size={16 * scale} circleColor={NutriColors.green} />
                    <Text style={claimedBadgeText(scale)}>Claimed</Text>
                  </View>
                ) : (
                  <Pressable
                    onPress={() => handleClaim(milestone.days)}
                    disabled={claimingDays === milestone.days}
                    style={claimRewardButton(scale)}>
                    <LinearGradient
                      colors={['#788B68', '#5E7350']}
                      style={claimRewardGradient(scale)}>
                      <Text style={claimRewardText(scale)}>
                        {claimingDays === milestone.days ? '…' : 'Claim'}
                      </Text>
                    </LinearGradient>
                  </Pressable>
                )
              ) : (
                <Text style={milestoneChip(milestone.status, scale)}>
                  {milestone.status === 'in-progress'
                    ? `${streakStats.currentStreak}/${milestone.days}`
                    : 'Locked'}
                </Text>
              )}
            </View>
          );
        })}
        </View>

        <Text style={sectionTitle(scale)}>Rewards</Text>
        <View style={rewardCycleWrap(scale)}>
          {(['weekly', 'monthly'] as RewardCycle[]).map((cycle) => (
            <Pressable
              key={cycle}
              onPress={() => setRewardCycle(cycle)}
              style={rewardCycleBtn(rewardCycle === cycle, scale)}>
              <Text
                style={[
                  rewardCycleText(scale),
                  rewardCycle === cycle && styles.rewardCycleTextActive,
                ]}>
                {cycle === 'weekly' ? 'Weekly' : 'Monthly'}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={rewardCycleHint(scale)}>
          Exact reward values are being finalized — earn them automatically once live.
        </Text>
        <View style={rewardList(scale)}>
          {REWARD_CATALOG[rewardCycle].map((reward) => (
            <View key={reward.key} style={[card(scale), rewardCard(scale)]}>
              <View style={rewardIconWrap(scale)}>
                <Image
                  source={BADGE_IMAGES[rewardCycle === 'weekly' ? 7 : 90]}
                  resizeMode="cover"
                  style={rewardBadgeImage(scale)}
                />
              </View>
              <View style={styles.rewardText}>
                <Text style={rewardTitle(scale)}>{reward.title}</Text>
                <Text style={rewardRequirement(scale)}>{reward.requirement}</Text>
                <Text style={rewardValue(scale)}>{reward.reward}</Text>
              </View>
              <View style={rewardSoonChip(scale)}>
                <Text style={rewardSoonText(scale)}>Soon</Text>
              </View>
            </View>
          ))}
        </View>

        <Text style={sectionTitle(scale)}>Streak Stats</Text>
        <View style={[card(scale), statsCard(scale)]}>
          <StatRow
            icon={<FlameTileIcon size={24 * scale} />}
            label="Current streak"
            value={`${streakStats.currentStreak} days`}
            scale={scale}
          />
          <View style={statDivider(scale)} />
          <StatRow
            icon={<TrophyIcon size={24 * scale} color={NutriColors.amber} />}
            label="Longest streak"
            value={`${streakStats.longestStreak} days`}
            scale={scale}
          />
          <View style={statDivider(scale)} />
          <StatRow
            icon={<BookIcon size={24 * scale} color={NutriColors.blue} />}
            label="Total recipes cooked"
            value={`${streakStats.totalRecipesCooked}`}
            scale={scale}
          />
        </View>
      </ScrollView>
    </View>
  );
}

function StatRow({
  icon,
  label,
  value,
  scale,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  scale: number;
}) {
  return (
    <View style={statRow(scale)}>
      {icon}
      <Text style={statLabel(scale)}>{label}</Text>
      <Text style={statValue(scale)}>{value}</Text>
    </View>
  );
}

const styles = {
  root: {
    flex: 1,
    backgroundColor: NutriColors.bg,
  } as ViewStyle,
  milestoneText: {
    flex: 1,
  } as ViewStyle,
  rewardCycleTextActive: {
    color: '#986B49',
  } as TextStyle,
  rewardText: {
    flex: 1,
  } as ViewStyle,
};

const loaderStyle: ViewStyle = {
  alignItems: 'center',
  justifyContent: 'center',
};

const title = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 34 * scale,
  fontWeight: '700',
  marginTop: 18 * scale,
  paddingHorizontal: 26 * scale,
});

const subtitle = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 15 * scale,
  marginTop: 6 * scale,
  paddingHorizontal: 26 * scale,
});

const card = (scale: number): ViewStyle => ({
  backgroundColor: NutriColors.card,
  borderRadius: 20 * scale,
  borderWidth: 1,
  borderColor: NutriColors.borderMuted,
});

const ruleText = (scale: number): TextStyle => ({
  color: NutriColors.textFaint,
  fontSize: 12.5 * scale,
  lineHeight: 18 * scale,
  marginTop: 6 * scale,
  paddingHorizontal: 26 * scale,
});

const sectionTitle = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 20 * scale,
  fontWeight: '700',
  marginTop: 30 * scale,
  paddingHorizontal: 26 * scale,
});

const milestoneList = (scale: number): ViewStyle => ({
  gap: 12 * scale,
  marginTop: 16 * scale,
  paddingHorizontal: 26 * scale,
});

const milestoneCard = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 14 * scale,
  padding: 16 * scale,
});

const milestoneIcon = (status: string, scale: number): ViewStyle => ({
  width: 58 * scale,
  height: 58 * scale,
  borderRadius: 16 * scale,
  overflow: 'hidden',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: NutriColors.track,
});

const badgeImage = (status: string, scale: number): ImageStyle => ({
  width: '100%',
  height: '100%',
  opacity: status === 'locked' ? 0.45 : 1,
});

const rewardBadgeImage = (scale: number): ImageStyle => ({
  width: 44 * scale,
  height: 44 * scale,
  borderRadius: 14 * scale,
});

const legendaryChip = (scale: number): ViewStyle => ({
  alignSelf: 'flex-start',
  marginTop: 5 * scale,
  paddingHorizontal: 9 * scale,
  paddingVertical: 3 * scale,
  borderRadius: 8 * scale,
  backgroundColor: 'rgba(94, 115, 80, 0.16)',
});

const legendaryChipText = (scale: number): TextStyle => ({
  color: '#5E7350',
  fontSize: 11 * scale,
  fontWeight: '600',
});

const milestoneName = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 16 * scale,
  fontWeight: '700',
});

const milestoneReward = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 13 * scale,
  marginTop: 3,
});

const milestoneChip = (status: string, scale: number): TextStyle => ({
  color: status === 'in-progress' ? NutriColors.primaryDeep : NutriColors.textFaint,
  fontSize: 13 * scale,
  fontWeight: '700',
});

const progressTrack = (scale: number): ViewStyle => ({
  height: 6 * scale,
  borderRadius: 3 * scale,
  backgroundColor: NutriColors.track,
  marginTop: 10 * scale,
  overflow: 'hidden',
});

const progressFill = (progress: number): ViewStyle => ({
  width: `${Math.min(100, Math.round(progress * 100))}%`,
  height: '100%',
  borderRadius: 3,
});

const statsCard = (scale: number): ViewStyle => ({
  marginHorizontal: 26 * scale,
  marginTop: 16 * scale,
  paddingHorizontal: 18 * scale,
  paddingVertical: 6 * scale,
  marginBottom: 200 * scale,
});

const statRow = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 14 * scale,
  paddingVertical: 16 * scale,
});

const statLabel = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 15 * scale,
  flex: 1,
});

const statValue = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 15 * scale,
  fontWeight: '700',
});

const statDivider = (scale: number): ViewStyle => ({
  height: 1,
  backgroundColor: NutriColors.divider,
});

const claimBanner = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12 * scale,
  marginHorizontal: 26 * scale,
  marginTop: 14 * scale,
  padding: 14 * scale,
  backgroundColor: 'rgba(120, 139, 104, 0.14)',
  borderColor: 'rgba(120, 139, 104, 0.45)',
});

const claimBannerText = (scale: number): TextStyle => ({
  color: NutriColors.green,
  fontSize: 14 * scale,
  fontWeight: '600',
  flex: 1,
});

const claimedBadge = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 6 * scale,
  paddingHorizontal: 10 * scale,
  paddingVertical: 5 * scale,
  borderRadius: 10 * scale,
  backgroundColor: 'rgba(120, 139, 104, 0.16)',
});

const claimedBadgeText = (scale: number): TextStyle => ({
  color: NutriColors.green,
  fontSize: 12.5 * scale,
  fontWeight: '700',
});

const claimRewardButton = (scale: number): ViewStyle => ({
  borderRadius: 12 * scale,
  overflow: 'hidden',
});

const claimRewardGradient = (scale: number): ViewStyle => ({
  paddingHorizontal: 16 * scale,
  paddingVertical: 8 * scale,
  borderRadius: 12 * scale,
  alignItems: 'center',
  justifyContent: 'center',
});

const claimRewardText = (scale: number): TextStyle => ({
  color: '#F7EBDD',
  fontSize: 13 * scale,
  fontWeight: '700',
});

const rewardCycleWrap = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  gap: 8 * scale,
  marginTop: 16 * scale,
  paddingHorizontal: 26 * scale,
});

const rewardCycleBtn = (active: boolean, scale: number): ViewStyle => ({
  flex: 1,
  alignItems: 'center',
  paddingVertical: 10 * scale,
  borderRadius: 12 * scale,
  backgroundColor: active ? 'rgba(201, 155, 112, 0.16)' : NutriColors.card,
  borderWidth: 1.2,
  borderColor: active ? NutriColors.primaryDeep : NutriColors.borderMuted,
});

const rewardCycleText = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 14 * scale,
  fontWeight: '700',
});

const rewardCycleHint = (scale: number): TextStyle => ({
  color: NutriColors.textFaint,
  fontSize: 12 * scale,
  lineHeight: 17 * scale,
  marginTop: 10 * scale,
  paddingHorizontal: 26 * scale,
});

const rewardList = (scale: number): ViewStyle => ({
  gap: 12 * scale,
  marginTop: 14 * scale,
  paddingHorizontal: 26 * scale,
  marginBottom: 150 * scale,
});

const rewardCard = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 14 * scale,
  padding: 16 * scale,
});

const rewardIconWrap = (scale: number): ViewStyle => ({
  width: 44 * scale,
  height: 44 * scale,
  borderRadius: 14 * scale,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: 'rgba(198, 140, 85, 0.16)',
});

const rewardTitle = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 15.5 * scale,
  fontWeight: '700',
});

const rewardRequirement = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 12.5 * scale,
  lineHeight: 17 * scale,
  marginTop: 2 * scale,
});

const rewardValue = (scale: number): TextStyle => ({
  color: '#986B49',
  fontSize: 12.5 * scale,
  fontWeight: '700',
  marginTop: 4 * scale,
});

const rewardSoonChip = (scale: number): ViewStyle => ({
  paddingHorizontal: 10 * scale,
  paddingVertical: 5 * scale,
  borderRadius: 9 * scale,
  backgroundColor: 'rgba(198, 140, 85, 0.14)',
  borderWidth: 1,
  borderColor: 'rgba(198, 140, 85, 0.4)',
});

const rewardSoonText = (scale: number): TextStyle => ({
  color: NutriColors.amber,
  fontSize: 11 * scale,
  fontWeight: '700',
});

