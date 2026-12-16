import { Alert, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useAuth } from '@/lib/auth';
import { API_URL } from '@/lib/api';
import { C, T } from '@/lib/theme';
import { initials } from '@/lib/format';
import { Button, Empty, Group, Row } from '@/components/ui';

const ROLE: Record<string, string> = { delegate: 'Delegate', host: 'Conference host', ambassador: 'TDS ambassador', admin: 'TDS staff' };

export default function Profile() {
  const { me, signOut } = useAuth();
  if (!me) return <Empty icon="people" title="Sign in to TDS" body="Your passes, payments and messages, in one place." action={<Button title="Sign in" onPress={() => router.push('/sign-in')} style={{ marginTop: 8, minWidth: 180 }} />} />;
  const u = me.user;
  const web = (path: string) => WebBrowser.openBrowserAsync(`${API_URL}${path}`);
  const out = () => {
    if (Platform.OS === 'web') return signOut();
    Alert.alert('Sign out of TDS?', 'Your passes stay saved to your account.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: signOut }]);
  };
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={s.card}>
        <View style={s.avatar}><Text style={s.initials}>{initials(u.name)}</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={T.title3}>{u.name}</Text>
          <Text style={T.subhead}>{ROLE[u.role]}{u.institution ? ` · ${u.institution}` : ''}</Text>
        </View>
      </View>
      {me.isTeam && (
        <Group header="Conference desk" footer="Scan delegate passes as they arrive. Works for hosts and team members with check-in access.">
          <Row icon="scan" title="Check in delegates" onPress={() => router.push('/scan')} />
        </Group>
      )}
      <Group>
        <Row icon="receipt" iconColor="#1F6FA8" title="Payments" onPress={() => router.push('/payments')} />
        <Row icon="heart" iconColor="#B8432F" title="Saved conferences" onPress={() => router.push('/saved')} />
      </Group>
      <Group>
        {u.role !== 'delegate' && <Row icon="globe" iconColor="#5B6B66" title={u.role === 'host' ? 'Host dashboard' : 'Dashboard'} sub="Opens the website" onPress={() => web(u.role === 'host' ? '/host' : u.role === 'admin' ? '/admin' : '/amb')} />}
        <Row icon="help" iconColor="#C77700" title="Help and refunds" onPress={() => web('/help')} />
        <Row icon="info" iconColor="#5B6B66" title="Account settings" sub="Opens the website" onPress={() => web('/settings')} />
      </Group>
      <Group footer={u.email}>
        <Row icon="out" iconColor={C.red} title="Sign out" destructive onPress={out} chevron={false} />
      </Group>
    </ScrollView>
  );
}
const s = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: 16, marginTop: 8, padding: 16, borderRadius: 16, backgroundColor: C.card },
  avatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: C.jade, alignItems: 'center', justifyContent: 'center' },
  initials: { color: '#fff', fontSize: 22, fontWeight: '700' },
});
