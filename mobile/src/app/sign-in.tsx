import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useAuth } from '@/lib/auth';
import { API_URL } from '@/lib/api';
import { C, T, DISPLAY } from '@/lib/theme';
import { success, warn } from '@/lib/haptics';
import { Button, ErrorText, Group } from '@/components/ui';

/** Demo accounts exist only on the sandbox build; set EXPO_PUBLIC_DEMO=0 for a store build. */
const DEMO = process.env.EXPO_PUBLIC_DEMO !== '0';

export default function SignIn() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async (e = email, p = password) => {
    setBusy(true); setErr(null);
    try { await signIn(e.trim(), p); success(); router.back(); } catch (x) { warn(); setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={s.brand}><View style={s.logo}><Text style={s.logoText}>TDS</Text></View><Text style={[T.title2, { textAlign: 'center' }]}>The Delegate Suite</Text><Text style={[T.subhead, { textAlign: 'center' }]}>Find conferences, pay once, carry your pass.</Text></View>
        <Group>
          <TextInput value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor="#A3AFAA" keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" style={s.input} accessibilityLabel="Email" />
          <TextInput value={password} onChangeText={setPassword} placeholder="Password" placeholderTextColor="#A3AFAA" secureTextEntry autoComplete="current-password" textContentType="password" style={s.input} onSubmitEditing={() => go()} accessibilityLabel="Password" />
        </Group>
        <ErrorText>{err}</ErrorText>
        <View style={{ marginHorizontal: 16, marginTop: 20, gap: 8 }}>
          <Button title="Sign in" onPress={() => go()} loading={busy} disabled={!email || !password} />
          <Button title="Create an account" kind="plain" onPress={() => WebBrowser.openBrowserAsync(`${API_URL}/signup`)} />
        </View>
        {DEMO && (
          <Group header="Try a demo account" footer="Sandbox only. No real payments are taken.">
            <Button title="Delegate" kind="secondary" onPress={() => go('delegate@demo.tds', 'Demo1234!')} style={s.demo} />
            <Button title="Conference host" kind="secondary" onPress={() => go('host@demo.tds', 'Demo1234!')} style={s.demo} />
          </Group>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
const s = StyleSheet.create({
  brand: { alignItems: 'center', gap: 6, marginTop: 28, marginHorizontal: 24 },
  logo: { width: 76, height: 76, borderRadius: 18, backgroundColor: C.jade, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  logoText: { fontFamily: DISPLAY, color: '#fff', fontSize: 34 },
  input: { fontSize: 17, color: C.ink, paddingHorizontal: 16, height: 50, outlineStyle: 'none' } as object,
  demo: { margin: 8, height: 46 },
});
