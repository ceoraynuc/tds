import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { useFetch } from '@/lib/use-fetch';
import type { Pass } from '@/lib/api';
import { C, T, DISPLAY, accent } from '@/lib/theme';
import { dateRange, placardCode, startsIn } from '@/lib/format';
import { tap } from '@/lib/haptics';
import { QR } from '@/components/qr';
import { Button, Empty, Loading, ErrorText } from '@/components/ui';

export default function Passes() {
  const { me } = useAuth();
  const { data, error, refreshing, refresh } = useFetch<{ passes: Pass[] }>(me ? 'passes' : null);
  if (!me) return <Empty icon="ticket" title="Your passes live here" body="Sign in to see your QR passes. They work offline at the venue." action={<Button title="Sign in" onPress={() => router.push('/sign-in')} style={{ marginTop: 8, minWidth: 180 }} />} />;
  const up = data?.passes.filter((p) => !p.isPast) ?? [];
  const past = data?.passes.filter((p) => p.isPast) ?? [];
  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      data={[...up, ...past]}
      keyExtractor={(p) => p.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.jade} />}
      contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}
      ListHeaderComponent={!data ? (error ? <ErrorText>{error}</ErrorText> : <Loading />) : undefined}
      ListEmptyComponent={data ? <Empty icon="ticket" title="No passes yet" body="Register for a conference and your pass appears here after payment." action={<Button title="Find a conference" onPress={() => router.navigate('/discover')} style={{ marginTop: 8 }} />} /> : undefined}
      renderItem={({ item, index }) => (
        <>
          {index === up.length && past.length > 0 && <Text style={[T.title3, { marginTop: 8 }]}>Past conferences</Text>}
          <PassCard p={item} />
        </>
      )}
    />
  );
}

function PassCard({ p }: { p: Pass }) {
  const when = startsIn(p.mun.startsOn);
  return (
    <Pressable onPress={() => { tap(); router.push(`/pass/${p.id}`); }} style={({ pressed }) => [s.card, p.isPast && { opacity: 0.6 }, pressed && { transform: [{ scale: 0.985 }] }]} accessibilityRole="button" accessibilityLabel={`Pass for ${p.mun.name}`}>
      <View style={[s.top, { backgroundColor: accent(p.mun.accent) }]}>
        <View style={{ flex: 1 }}>
          <Text style={s.code} numberOfLines={1} adjustsFontSizeToFit>{placardCode(p.mun.name)}</Text>
          <Text style={s.mun} numberOfLines={1}>{p.mun.name}</Text>
        </View>
        {when && !p.isPast ? <View style={s.badge}><Text style={s.badgeText}>{when}</Text></View> : null}
      </View>
      <View style={s.body}>
        <View style={{ flex: 1, gap: 10 }}>
          <Info label="Delegate" value={p.name} />
          <Info label="Committee" value={p.committee ? `${p.committee} · ${p.portfolio ?? 'Allotting soon'}` : 'Allotting soon'} />
          <Info label="Dates" value={dateRange(p.mun.startsOn, p.mun.endsOn)} />
        </View>
        {p.qr ? <View style={s.qr}><QR value={p.qr} size={96} /></View> : null}
      </View>
      {p.checkedInAt ? <Text style={s.checked}>Checked in</Text> : null}
    </Pressable>
  );
}
const Info = ({ label, value }: { label: string; value: string }) => <View><Text style={T.footnote}>{label}</Text><Text style={T.headline} numberOfLines={1}>{value}</Text></View>;

const s = StyleSheet.create({
  card: { borderRadius: 20, backgroundColor: C.card, overflow: 'hidden', shadowColor: '#12231F', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  top: { flexDirection: 'row', alignItems: 'flex-start', padding: 16, paddingBottom: 14 },
  code: { fontFamily: DISPLAY, fontSize: 44, lineHeight: 48, color: '#fff' },
  mun: { color: 'rgba(255,255,255,0.92)', fontSize: 15, fontWeight: '600' },
  badge: { backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  body: { flexDirection: 'row', gap: 12, padding: 16, alignItems: 'center' },
  qr: { padding: 4, borderRadius: 10, backgroundColor: '#fff', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  checked: { color: C.jade, fontWeight: '600', fontSize: 14, paddingHorizontal: 16, paddingBottom: 14, marginTop: -6 },
});
