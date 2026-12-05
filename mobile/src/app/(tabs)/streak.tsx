import type { ReactNode } from 'react';
import { useCallback, useState } from 'react';
import { Pressable, ActivityIndicator, ScrollView, Text, View, type TextStyle, type ViewStyle } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';

import { NutriColors } from '@/constants/nutri';
import { useAppFrame } from '@/hooks/use-app-frame';
import { FlameIcon } from '@/components/dashboard/icons';
import { ProgressRing } from '@/components/dashboard/ProgressRing';
import {
  BookIcon,
  CheckCircleIcon,
  CheckIcon,
  FlameTileIcon,
  StarIcon,
  TrophyIcon,
} from '@/components/icons';
import { api, type StreakPayload } from '@/lib/api';

type RewardCycle = 'weekly' | 'monthly';

type RewardItem = {
  key: string;
  title: string;
  requirement: string;
  reward: string;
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
      title: '45-Day Master',
      requirement: 'Keep a 45-day cooking streak',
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

        <View style={ringWrapStyle(scale)}>
          <ProgressRing
            size={236 * scale}
            strokeWidth={15 * scale}
            trackColor={NutriColors.track}
            lineCap="round"
            segments={[{ colors: ['#986B49', '#D6B28C'], startDeg: 40, sweepDeg: 280 }]}>
            <FlameIcon size={46 * scale} />
            <Text style={ringValue(scale)}>{streakStats.currentStreak}</Text>
            <Text style={ringLabel(scale)}>Day Streak</Text>
          </ProgressRing>
        </View>

        <View style={weekRow(scale)}>
          {streakWeek.map((entry) => (
            <View key={entry.day} style={weekItem}>
              <View style={weekCircle(entry, scale)}>
                {entry.done ? (
                  <CheckIcon size={18 * scale} color="#F7EBDD" />
                ) : entry.isToday ? (
                  <StarIcon size={18 * scale} color={NutriColors.primaryDeep} />
                ) : null}
              </View>
              <Text
                style={[
                  weekDay(scale),
                  entry.isToday && { color: NutriColors.primaryDeep, fontWeight: '700' },
                ]}>
                {entry.day}
              </Text>
            </View>
          ))}
        </View>

        <View style={[card(scale), keepUpCard(scale)]}>
          <StarIcon size={24 * scale} color={NutriColors.primaryDeep} />
          <View style={styles.keepUpText}>
            <Text style={keepUpTitle(scale)}>Keep it up!</Text>
            <Text style={keepUpBody(scale)}>
              You&apos;re {daysToNextMilestone} days away from your next milestone.
            </Text>
          </View>
        </View>

        {claimSuccessMessage ? (
          <View style={[card(scale), claimBanner(scale)]}>
            <CheckCircleIcon size={24 * scale} circleColor={NutriColors.green} />
            <Text style={claimBannerText(scale)}>{claimSuccessMessage}</Text>
          </View>
        ) : null}

        <Text style={sectionTitle(scale)}>Milestones &amp; Rewards</Text>
        <View style={milestoneList(scale)}>
          {streakMilestones.map((milestone) => {
            const milestoneProgress =
              milestone.days > 0 ? Math.min(1, streakStats.currentStreak / milestone.days) : 0;
            return (
              <View key={milestone.name} style={[card(scale), milestoneCard(scale)]}>
                <View style={milestoneIcon(milestone.status, scale)}>
                  {milestone.status === 'completed' ? (
                    <CheckIcon size={20 * scale} color="#5E7350" />
                  ) : milestone.status === 'in-progress' ? (
                    <FlameTileIcon size={22 * scale} />
                  ) : (
                    <TrophyIcon size={22 * scale} color={NutriColors.textFaint} />
                  )}
                </View>
                <View style={styles.milestoneText}>
                  <Text style={milestoneName(scale)}>{milestone.name}</Text>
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
                {rewardCycle === 'weekly' ? (
                  <StarIcon size={22 * scale} color={NutriColors.amber} />
                ) : (
                  <TrophyIcon size={22 * scale} color={NutriColors.amber} />
                )}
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
  keepUpText: {
    flex: 1,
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

const ringWrapStyle = (scale: number): ViewStyle => ({
  alignItems: 'center',
  marginTop: 30 * scale,
});

const ringValue = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 58 * scale,
  fontWeight: '700',
  lineHeight: 62 * scale,
  marginTop: 8 * scale,
});

const ringLabel = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 16 * scale,
  fontWeight: '500',
});

const weekRow = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  justifyContent: 'space-between',
  marginTop: 30 * scale,
  paddingHorizontal: 30 * scale,
});

const weekItem: ViewStyle = {
  alignItems: 'center',
};

const weekCircle = (
  entry: { day: string; done: boolean; isToday: boolean },
  scale: number
): ViewStyle => ({
  width: 40 * scale,
  height: 40 * scale,
  borderRadius: 20 * scale,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: entry.done ? '#788B68' : 'transparent',
  borderWidth: 1.6,
  borderColor: entry.done
    ? '#788B68'
    : entry.isToday
      ? NutriColors.primaryDeep
      : NutriColors.track,
});

const weekDay = (scale: number): TextStyle => ({
  color: NutriColors.textFaint,
  fontSize: 11.5 * scale,
  marginTop: 8 * scale,
});

const card = (scale: number): ViewStyle => ({
  backgroundColor: NutriColors.card,
  borderRadius: 20 * scale,
  borderWidth: 1,
  borderColor: NutriColors.borderMuted,
});

const keepUpCard = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 14 * scale,
  padding: 18 * scale,
  marginHorizontal: 26 * scale,
  marginTop: 26 * scale,
});

const keepUpTitle = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 17 * scale,
  fontWeight: '700',
});

const keepUpBody = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 14 * scale,
  marginTop: 4 * scale,
  lineHeight: 20 * scale,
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
  width: 44 * scale,
  height: 44 * scale,
  borderRadius: 14 * scale,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor:
    status === 'completed'
      ? 'rgba(120, 139, 104, 0.18)'
      : status === 'in-progress'
        ? 'rgba(201, 155, 112, 0.16)'
        : NutriColors.track,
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

