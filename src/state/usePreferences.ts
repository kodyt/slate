import AsyncStorage from '@react-native-async-storage/async-storage';
import { useStore } from 'zustand';
import { createPreferencesStore } from './preferences';

const preferences = createPreferencesStore(AsyncStorage);

export function usePreferences() {
  return useStore(preferences);
}

export function useHydration() {
  return useStore(preferences.hydration);
}

export function retryHydration() {
  void preferences.persist.rehydrate();
}

export function useSaving() {
  return useStore(preferences.saving);
}

export function useEditFailed() {
  return useStore(preferences.editFailed);
}
