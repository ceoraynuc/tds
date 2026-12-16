import { Tabs } from 'expo-router';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';

/** The browser has no native tab bar, so the web preview uses a bottom bar that matches the phone layout. */
const icon = (name: keyof typeof MaterialIcons.glyphMap) => ({ color, size }: { color: unknown; size: number }) => <MaterialIcons name={name} color={color as string} size={size} />;

export default function Layout() {
  const { me } = useAuth();
  const unread = (me?.unread.messages ?? 0) + (me?.unread.notifications ?? 0);
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: C.jade, tabBarInactiveTintColor: '#7A8984', tabBarStyle: { backgroundColor: 'rgba(250,251,249,0.97)', borderTopColor: C.line, height: 84, paddingTop: 6 }, tabBarLabelStyle: { fontSize: 11, fontWeight: '600' } }}>
      <Tabs.Screen name="discover" options={{ title: 'Discover', tabBarIcon: icon('explore') }} />
      <Tabs.Screen name="passes" options={{ title: 'Passes', tabBarIcon: icon('confirmation-number') }} />
      <Tabs.Screen name="inbox" options={{ title: 'Inbox', tabBarIcon: icon('inbox'), tabBarBadge: unread || undefined }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('account-circle') }} />
    </Tabs>
  );
}
