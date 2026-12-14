// secureStore.ts
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { StateStorage } from 'zustand/middleware';

export const secureStorage: StateStorage = {
  getItem: async (name: string) => {
    if (Platform.OS === 'web') {
      try {
        return typeof window !== 'undefined' ? window.localStorage.getItem(name) : null;
      } catch {
        return null;
      }
    }
    const value = await SecureStore.getItemAsync(name);
    return value ?? null;
  },

  setItem: async (name: string, value: string) => {
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined') window.localStorage.setItem(name, value);
      } catch {}
      return;
    }
    await SecureStore.setItemAsync(name, value, {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
    });
  },

  removeItem: async (name: string) => {
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined') window.localStorage.removeItem(name);
      } catch {}
      return;
    }
    await SecureStore.deleteItemAsync(name);
  },
};
