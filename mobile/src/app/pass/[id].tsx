import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useFetch } from '@/lib/use-fetch';
import type { Pass } from '@/lib/api';
import { C, T, DISPLAY, accent } from '@/lib/theme';
import { dateRange, placardCode } from '@/lib/format';
import { QR } from '@/components/qr';
import { Group, Row, Loading } from '@/components/ui';

export default function PassScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useFetch<{ passes: Pass[] }>('passes');
  const p = data?.passes.find((x) => x.id === id);
  if (!p) return <Loading />;
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={[s.head, { backgroundColor: accent(p.mun.accent) }]}>
        <Text style={s.code}>{placardCode(p.mun.name)}</Text>
        <Text style={s.mun}>{p.mun.name}</Text>
      </View>
      <View style={s.qrCard}>
        {p.qr ? <QR value={p.qr} size={240} /> : null}
        <Text style={s.passCode} selectable>{p.code}</Text>
        <Text style={T.subhead}>{p.checkedInAt ? 'Checked in. Keep this for the rest of the conference.' : 'Show this at the registration desk.'}</Text>
      </View>
      <Group>
        <Row title="Delegate" value={p.name} />
        <Row title="Committee" value={p.committee ?? 'Allotting soon'} />
        <Row title="Portfolio" value={p.portfolio ?? 'Allotting soon'} />
        {p.delegation ? <Row title="Delegation" value={p.delegation} /> : null}
      </Group>
      <Group>
        <Row icon="calendar" title={dateRange(p.mun.startsOn, p.mun.endsOn)} />
        <Row icon="pin" title={p.mun.venue ?? p.mun.city} sub={p.mun.city} />
      </Group>
    </ScrollView>
  );
}
const s = StyleSheet.create({
  head: { margin: 16, marginBottom: 0, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 18 },
  code: { fontFamily: DISPLAY, fontSize: 64, lineHeight: 68, color: '#fff' },
  mun: { color: '#fff', fontSize: 17, fontWeight: '600' },
  qrCard: { marginHorizontal: 16, backgroundColor: C.card, borderBottomLeftRadius: 20, borderBottomRightRadius: 20, alignItems: 'center', padding: 24, gap: 10 },
  passCode: { fontSize: 20, fontWeight: '700', letterSpacing: 1.5, color: C.ink, fontVariant: ['tabular-nums'] },
});
