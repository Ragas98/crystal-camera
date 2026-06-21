import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

export type Unit = 'kg' | 'lb';

export interface PrivacySettings {
  publicProfile: boolean;
  showWorkoutHistory: boolean;
  showActivityLevel: boolean;
  showStats: boolean;
}

interface SettingsState {
  notificationsEnabled: boolean;
  workoutReminders: boolean;
  goalReminders: boolean;
  nutritionReminders: boolean;
  darkMode: boolean;
  unit: Unit;
  privacy: PrivacySettings;
  profileAge: number | null;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setNotificationsEnabled: (notificationsEnabled: boolean) => Promise<void>;
  setWorkoutReminders: (workoutReminders: boolean) => Promise<void>;
  setGoalReminders: (goalReminders: boolean) => Promise<void>;
  setNutritionReminders: (nutritionReminders: boolean) => Promise<void>;
  setDarkMode: (darkMode: boolean) => Promise<void>;
  setUnit: (unit: Unit) => Promise<void>;
  setPrivacy: (privacy: Partial<PrivacySettings>) => Promise<void>;
  setProfileAge: (age: number | null) => Promise<void>;
  resetSettings: () => Promise<void>;
  persist: () => Promise<void>;
}

const STORAGE_KEY = 'fittrack.settings.v1';

const defaultPrivacy: PrivacySettings = {
  publicProfile: true,
  showWorkoutHistory: true,
  showActivityLevel: true,
  showStats: true,
};

const defaultState = {
  notificationsEnabled: true,
  workoutReminders: true,
  goalReminders: true,
  nutritionReminders: true,
  darkMode: true,
  unit: 'kg' as Unit,
  privacy: defaultPrivacy,
  profileAge: null,
  hydrated: false,
};

function parseSettings(raw: string | null) {
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<SettingsState>;
    return {
      ...defaultState,
      ...parsed,
      privacy: {
        ...defaultPrivacy,
        ...(parsed.privacy ?? {}),
      },
      hydrated: true,
    };
  } catch {
    return null;
  }
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...defaultState,

  hydrate: async () => {
    const stored = parseSettings(await SecureStore.getItemAsync(STORAGE_KEY));
    if (stored) set(stored);
    else set({ hydrated: true });
  },

  setNotificationsEnabled: async (notificationsEnabled) => {
    set({ notificationsEnabled });
    await get().persist();
  },

  setWorkoutReminders: async (workoutReminders) => {
    set({ workoutReminders });
    await get().persist();
  },

  setGoalReminders: async (goalReminders) => {
    set({ goalReminders });
    await get().persist();
  },

  setNutritionReminders: async (nutritionReminders) => {
    set({ nutritionReminders });
    await get().persist();
  },

  setDarkMode: async (darkMode) => {
    set({ darkMode });
    await get().persist();
  },

  setUnit: async (unit) => {
    set({ unit });
    await get().persist();
  },

  setPrivacy: async (privacy) => {
    set(state => ({ privacy: { ...state.privacy, ...privacy } }));
    await get().persist();
  },

  setProfileAge: async (age) => {
    set({ profileAge: age });
    await get().persist();
  },

  resetSettings: async () => {
    await SecureStore.deleteItemAsync(STORAGE_KEY);
    set({ ...defaultState, hydrated: true });
  },

  persist: async () => {
    const { hydrated, ...settings } = get();
    try {
      await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(settings));
    } catch (e) {
      console.error('[SettingsStore] Failed to persist settings:', e);
    }
  },
}));
