import { Stack } from 'expo-router';
import { C } from '@/lib/theme';

export default function Layout() {
  return (
    <Stack screenOptions={{ headerLargeTitle: true, headerShadowVisible: false, headerLargeTitleShadowVisible: false, headerStyle: { backgroundColor: C.bg }, headerLargeStyle: { backgroundColor: C.bg }, headerTitleStyle: { color: C.ink }, headerTintColor: C.jade, contentStyle: { backgroundColor: C.bg } }}>
      <Stack.Screen name="index" options={{ title: 'Discover' }} />
    </Stack>
  );
}
