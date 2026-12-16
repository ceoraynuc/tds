import { Platform } from 'react-native';
import * as H from 'expo-haptics';

const on = Platform.OS !== 'web';
export const tap = () => { if (on) H.selectionAsync().catch(() => {}); };
export const success = () => { if (on) H.notificationAsync(H.NotificationFeedbackType.Success).catch(() => {}); };
export const warn = () => { if (on) H.notificationAsync(H.NotificationFeedbackType.Error).catch(() => {}); };
