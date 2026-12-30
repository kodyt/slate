import { createStore } from 'zustand/vanilla';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type { ReminderOptions } from '../domain/reminders';
import { validWindow } from '../domain/watch';

interface Preferences {
  spoilerFree: boolean;
  setSpoilerFree: (enabled: boolean) => Promise<void>;
  reminders: ReminderOptions;
  setReminder: (key: keyof ReminderOptions, enabled: boolean) => Promise<void>;
  favoriteTeamIds: string[];
  startMinutes: number;
  endMinutes: number;
  onboardingComplete: boolean;
  toggleFavorite: (teamId: string) => void;
  setWindow: (startMinutes: number, endMinutes: number) => void;
  completeOnboarding: () => Promise<void>;
}

type Hydration = 'loading' | 'ready' | 'error';

function restorePreferences(saved: unknown, current: Preferences): Preferences {
  if (!saved || typeof saved !== 'object') return current;
  const { favoriteTeamIds, startMinutes, endMinutes, onboardingComplete, reminders, spoilerFree } =
    saved as Partial<Preferences>;
  if (
    !Array.isArray(favoriteTeamIds) ||
    !favoriteTeamIds.every((id) => typeof id === 'string' && id.length > 0) ||
    typeof startMinutes !== 'number' ||
    typeof endMinutes !== 'number' ||
    !validWindow(startMinutes, endMinutes)
  )
    return current;

  // Phase 1 stored all three preferences without a completion flag. A new user
  // editing during setup always persists an explicit false until Finish.
  return {
    ...current,
    spoilerFree: spoilerFree === true,
    reminders: { favorites: reminders?.favorites === true, inWindow: reminders?.inWindow === true },
    favoriteTeamIds,
    startMinutes,
    endMinutes,
    onboardingComplete: onboardingComplete === undefined || onboardingComplete === true,
  };
}

export function createPreferencesStore(storage: StateStorage) {
  // Keep load state outside persist so a failed read cannot write defaults over existing data.
  const hydration = createStore<Hydration>(() => 'loading');
  const saving = createStore<boolean>(() => false);
  const editFailed = createStore<boolean>(() => false);

  // Edits stay in memory on disk failure. Every subsequent edit and the final
  // confirmation persist the full snapshot, so no separate write queue is needed.
  async function saveEdit(write: () => unknown) {
    try {
      await write();
      editFailed.setState(false);
    } catch {
      editFailed.setState(true);
    }
  }

  const preferences = createStore<Preferences>()(
    persist(
      (set) => ({
        spoilerFree: false,
        setSpoilerFree: (enabled) => saveEdit(() => set({ spoilerFree: enabled })),
        reminders: { favorites: false, inWindow: false },
        setReminder: (key, enabled) =>
          saveEdit(() => set(({ reminders }) => ({ reminders: { ...reminders, [key]: enabled } }))),
        favoriteTeamIds: [],
        startMinutes: 18 * 60,
        endMinutes: 22 * 60,
        onboardingComplete: false,
        completeOnboarding: async () => {
          saving.setState(true);
          try {
            await set({ onboardingComplete: true });
            editFailed.setState(false);
          } catch (error) {
            // The persist middleware updates memory first. Keep setup mounted
            // until disk confirms the write, reverting the flag on failure.
            await set({ onboardingComplete: false });
            throw error;
          } finally {
            saving.setState(false);
          }
        },
        toggleFavorite: (id) =>
          saveEdit(() =>
            set(({ favoriteTeamIds: ids }) => ({
              favoriteTeamIds: ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id],
            })),
          ),
        setWindow: (startMinutes, endMinutes) => {
          if (!validWindow(startMinutes, endMinutes))
            throw new RangeError('Invalid viewing window');
          return saveEdit(() => set({ startMinutes, endMinutes }));
        },
      }),
      {
        name: 'slate.preferences.v1',
        storage: createJSONStorage(() => storage),
        merge: restorePreferences,
        onRehydrateStorage: () => {
          hydration.setState('loading');
          return (value) => hydration.setState(value ? 'ready' : 'error');
        },
      },
    ),
  );
  return Object.assign(preferences, { hydration, saving, editFailed });
}
