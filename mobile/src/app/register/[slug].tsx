import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFetch } from '@/lib/use-fetch';
import { api, type MunDetail } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { C, T } from '@/lib/theme';
import { rs } from '@/lib/format';
import { tap, success, warn } from '@/lib/haptics';
import { Icon, type IconName } from '@/components/icon';
import { Button, Group, Loading, ErrorText } from '@/components/ui';

const METHODS: { id: 'card' | 'wallet' | 'bank_transfer'; label: string; sub: string; icon: IconName }[] = [
  { id: 'card', label: 'Debit or credit card', sub: 'Confirmed straight away', icon: 'card' },
  { id: 'wallet', label: 'JazzCash or Easypaisa', sub: 'Confirmed straight away', icon: 'wallet' },
  { id: 'bank_transfer', label: 'Bank transfer', sub: 'TDS confirms within a working day', icon: 'bank' },
];
const key = () => `app-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

export default function Register() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { me } = useAuth();
  const insets = useSafeAreaInsets();
  const { data } = useFetch<{ mun: MunDetail }>(`muns/${slug}`);
  const [name, setName] = useState(me?.user.name ?? '');
  const [email, setEmail] = useState(me?.user.email ?? '');
  const [phone, setPhone] = useState(me?.user.phone ?? '');
  const [school, setSchool] = useState(me?.user.institution ?? '');
  const [prefs, setPrefs] = useState<string[]>([]);
  const [method, setMethod] = useState<(typeof METHODS)[number]['id']>('card');
  const [code, setCode] = useState('');
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [idem] = useState(key);
  const m = data?.mun;
  if (!m) return <Loading />;
  const need = Math.min(3, m.committees.length);
  const pick = (id: string) => { tap(); setPrefs((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < need ? [...p, id] : p)); };
  const ready = name.trim() && email.trim() && prefs.length === need && agree;

  const pay = async () => {
    setBusy(true); setErr(null);
    try {
      const r = await api<{ paymentId: string; checkoutUrl: string }>('registrations', { body: {
        munId: m.id, type: 'individual', seats: [{ name, email, phone, institution: school, prefs }], referralCode: code || undefined, method, idempotencyKey: idem, agree: true,
      } });
      await WebBrowser.openAuthSessionAsync(r.checkoutUrl, 'tds://');
      const p = await api<{ payment: { status: string } }>(`payments/${r.paymentId}`);
      if (p.payment.status === 'paid') { success(); router.dismissAll(); router.navigate('/passes'); }
      else if (p.payment.status === 'pending') { success(); router.dismissAll(); router.navigate('/profile'); }
      else { warn(); setErr('The payment did not go through. Your seat is held for a few minutes, so you can try again.'); }
    } catch (e) { warn(); setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
        <Text style={[T.title2, { marginHorizontal: 20, marginTop: 16 }]}>{m.name}</Text>
        <Text style={[T.subhead, { marginHorizontal: 20, marginTop: 4 }]}>One delegate seat. Delegations register on the website.</Text>
        <Group header="Delegate">
          <Field label="Full name" value={name} onChange={setName} autoComplete="name" />
          <Field label="Email" value={email} onChange={setEmail} keyboard="email-address" autoComplete="email" />
          <Field label="Mobile" value={phone ?? ''} onChange={setPhone} keyboard="phone-pad" autoComplete="tel" placeholder="03xx xxxxxxx" />
          <Field label="School" value={school ?? ''} onChange={setSchool} placeholder="Optional" />
        </Group>
        <Group header={`Committees · pick ${need} in order`} footer="Your first choice is tried first when seats are allotted.">
          {m.committees.map((c) => {
            const i = prefs.indexOf(c.id);
            return (
              <Pressable key={c.id} onPress={() => pick(c.id)} style={s.pref} accessibilityRole="checkbox" accessibilityState={{ checked: i >= 0 }}>
                <View style={[s.rank, i >= 0 && s.rankOn]}>{i >= 0 ? <Text style={s.rankText}>{i + 1}</Text> : null}</View>
                <View style={{ flex: 1 }}><Text style={T.body}>{c.code} · {c.name}</Text>{c.topic ? <Text style={T.footnote} numberOfLines={1}>{c.topic}</Text> : null}</View>
                <Text style={T.footnote}>{c.free ? `${c.free} free` : 'Full'}</Text>
              </Pressable>
            );
          })}
        </Group>
        <Group header="Pay with">
          {METHODS.map((x) => (
            <Pressable key={x.id} onPress={() => { tap(); setMethod(x.id); }} style={s.pref} accessibilityRole="radio" accessibilityState={{ selected: method === x.id }}>
              <Icon name={x.icon} size={22} color={C.jade} />
              <View style={{ flex: 1 }}><Text style={T.body}>{x.label}</Text><Text style={T.footnote}>{x.sub}</Text></View>
              <View style={[s.radio, method === x.id && s.radioOn]} />
            </Pressable>
          ))}
        </Group>
        <Group header="Discount code">
          <Field label="Code" value={code} onChange={(v) => setCode(v.toUpperCase())} placeholder="Optional" autoCapitalize="characters" />
        </Group>
        <View style={s.agree}>
          <Switch value={agree} onValueChange={(v) => { tap(); setAgree(v); }} trackColor={{ true: C.jade }} accessibilityLabel="Agree to the terms" />
          <Text style={[T.callout, { flex: 1 }]}>I agree to the conference rules and the TDS refund policy.</Text>
        </View>
        <ErrorText>{err}</ErrorText>
      </ScrollView>
      <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={{ flex: 1 }}><Text style={s.total}>{rs(m.fee)}</Text><Text style={T.footnote}>{code ? 'Discount applied at checkout' : 'Total'}</Text></View>
        <Button title={`Pay ${rs(m.fee)}`} onPress={pay} loading={busy} disabled={!ready} style={{ minWidth: 170 }} />
      </View>
    </KeyboardAvoidingView>
  );
}

function Field({ label, value, onChange, keyboard, placeholder, autoComplete, autoCapitalize }: {
  label: string; value: string; onChange: (v: string) => void; keyboard?: 'email-address' | 'phone-pad'; placeholder?: string; autoComplete?: 'name' | 'email' | 'tel'; autoCapitalize?: 'characters';
}) {
  return (
    <View style={s.field}>
      <Text style={[T.body, { width: 96, flexShrink: 0 }]} numberOfLines={1}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder ?? label} placeholderTextColor="#A3AFAA" keyboardType={keyboard} autoComplete={autoComplete}
        autoCapitalize={autoCapitalize ?? (keyboard ? 'none' : 'words')} style={s.input} accessibilityLabel={label} />
    </View>
  );
}

const s = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, minHeight: 50 },
  input: { flex: 1, minWidth: 0, fontSize: 17, color: C.ink, paddingVertical: 12, outlineStyle: 'none' } as object,
  pref: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 54 },
  rank: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: '#B3BCB8', alignItems: 'center', justifyContent: 'center' },
  rankOn: { backgroundColor: C.jade, borderColor: C.jade },
  rankText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: '#B3BCB8' },
  radioOn: { borderWidth: 7, borderColor: C.jade },
  agree: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 20, marginTop: 24 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 12, backgroundColor: C.bg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  total: { fontSize: 20, fontWeight: '700', color: C.ink, fontVariant: ['tabular-nums'] },
});
