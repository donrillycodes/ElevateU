import { initializeApp } from 'firebase/app';
import { initializeAuth, connectAuthEmulator, getReactNativePersistence } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Development uses an isolated project, even when the old firebase.js exists.
export const local = process.env.EXPO_PUBLIC_FIREBASE_TARGET !== 'live';
if (!__DEV__ && local) throw new Error('Configure Firebase before a release build.');
const config = local ? {
  projectId: 'demo-elevateu', apiKey: 'demo-elevateu', appId: 'demo-elevateu',
} : {
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
};
if (!config.apiKey || !config.projectId || !config.appId) throw new Error('Missing Firebase settings.');
const app = initializeApp(config, local ? 'demo' : 'live');
export const auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
export const db = getFirestore(app);
// Enabling Storage also requires a provisioned bucket and owner-scoped rules.
export const storage = !local && process.env.EXPO_PUBLIC_ENABLE_AVATARS === 'true'
  ? getStorage(app) : null;
if (local) {
  const host = Platform.OS === 'android' ? '10.0.2.2' : '127.0.0.1';
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
}
