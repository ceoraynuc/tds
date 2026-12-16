import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/** The session token lives in the Keychain (iOS) or Keystore (Android); the web build uses localStorage. */
export const tokenStore = {
  async get() { return Platform.OS === 'web' ? globalThis.localStorage?.getItem('tds_token') ?? null : SecureStore.getItemAsync('tds_token'); },
  async set(v: string) { if (Platform.OS === 'web') globalThis.localStorage?.setItem('tds_token', v); else await SecureStore.setItemAsync('tds_token', v); },
  async clear() { if (Platform.OS === 'web') globalThis.localStorage?.removeItem('tds_token'); else await SecureStore.deleteItemAsync('tds_token'); },
};
