import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { AuthProvider, useAuth } from '@/lib/auth';
import { C, DISPLAY } from '@/lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Root() {
  const { ready } = useAuth();
  const [fonts] = useFonts({ [DISPLAY]: require('../../assets/fonts/BigShoulders-ExtraBold.ttf') });
  useEffect(() => { if (ready && fonts) SplashScreen.hideAsync().catch(() => {}); }, [ready, fonts]);
  if (!ready || !fonts) return null;
  return (
    <Stack screenOptions={{ contentStyle: { backgroundColor: C.bg }, headerTintColor: C.jade, headerTitleStyle: { color: C.ink }, headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false, headerStyle: { backgroundColor: C.bg } }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="mun/[slug]" options={{ title: '', headerTransparent: true, headerStyle: { backgroundColor: 'transparent' } }} />
      <Stack.Screen name="register/[slug]" options={{ title: 'Register', presentation: 'modal' }} />
      <Stack.Screen name="pass/[id]" options={{ title: 'Pass', presentation: 'modal' }} />
      <Stack.Screen name="thread/[id]" options={{ title: 'Conversation' }} />
      <Stack.Screen name="sign-in" options={{ title: 'Sign in', presentation: 'modal' }} />
      <Stack.Screen name="scan" options={{ title: 'Check in', presentation: 'fullScreenModal', headerStyle: { backgroundColor: '#000' }, headerTitleStyle: { color: '#fff' }, headerTintColor: '#fff' }} />
      <Stack.Screen name="payments" options={{ title: 'Payments' }} />
      <Stack.Screen name="saved" options={{ title: 'Saved' }} />
    </Stack>
  );
}

export default function Layout() {
  return <AuthProvider><StatusBar style="dark" /><Root /></AuthProvider>;
}
