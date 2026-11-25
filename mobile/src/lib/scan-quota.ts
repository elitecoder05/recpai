import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const SCANS_USED_KEY = 'nutriai.freeScansUsed';
const PREMIUM_KEY = 'nutriai.isPremium';

export const FREE_SCAN_LIMIT = 2;

async function getItem(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return localStorage.getItem(key);
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function setItem(key: string, value: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      localStorage.setItem(key, value);
      return;
    }
    await SecureStore.setItemAsync(key, value);
  } catch {
    // persistence unavailable — quota falls back to this session only
  }
}

export async function getScansUsed(): Promise<number> {
  const parsed = Number(await getItem(SCANS_USED_KEY));
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
}

export async function incrementScansUsed(): Promise<number> {
  const used = (await getScansUsed()) + 1;
  await setItem(SCANS_USED_KEY, String(used));
  return used;
}

export async function isPremiumUser(): Promise<boolean> {
  return (await getItem(PREMIUM_KEY)) === 'true';
}

export async function setPremiumUser(premium: boolean): Promise<void> {
  await setItem(PREMIUM_KEY, premium ? 'true' : 'false');
}

export async function canScanForFree(): Promise<boolean> {
  if (await isPremiumUser()) return true;
  return (await getScansUsed()) < FREE_SCAN_LIMIT;
}

/** Runs `start` only when the user still has scans available. */
export async function guardScan(start: () => void, blocked: () => void): Promise<void> {
  if (await canScanForFree()) {
    await incrementScansUsed();
    start();
  } else {
    blocked();
  }
}
