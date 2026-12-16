import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFetch } from '@/lib/use-fetch';
import { api, type MunDetail } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { C, T, DISPLAY, accent } from '@/lib/theme';
import { rs, dateRange, placardCode, startsIn } from '@/lib/format';
import { tap, success } from '@/lib/haptics';
import { Icon } from '@/components/icon';
import { Button, Group, Row, Loading, ErrorText } from '@/components/ui';

export default function MunScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { me } = useAuth();
  const { data, error, reload } = useFetch<{ mun: MunDetail }>(`muns/${slug}`);
  const insets = useSafeAreaInsets();
  const [saved, setSaved] = useState<boolean | null>(null);
  const m = data?.mun;
  if (!m) return <View style={{ flex: 1 }}>{error ? <ErrorText>{error}</ErrorText> : <Loading />}</View>;
  const isSaved = saved ?? m.saved;
  const toggleSave = async () => {
    if (!me) return router.push('/sign-in');
    tap(); setSaved(!isSaved);
    try { const r = await api<{ saved: boolean }>(`muns/${m.id}/save`, { method: 'POST' }); setSaved(r.saved); if (r.saved) success(); } catch { setSaved(isSaved); }
  };
  const open = m.registrationOpen && m.seatsLeft > 0;
  const byDay = m.schedule.reduce<Record<number, MunDetail['schedule']>>((acc, x) => { (acc[x.day] ??= []).push(x); return acc; }, {});

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ headerRight: () => (
        <Pressable onPress={toggleSave} hitSlop={12} accessibilityRole="button" accessibilityLabel={isSaved ? 'Remove from saved' : 'Save conference'} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', marginRight: Platform.OS === 'web' ? 12 : 0 }}>
          <Icon name={isSaved ? 'heartFill' : 'heart'} size={20} color="#fff" />
        </Pressable>
      ) }} />
      <ScrollView contentInsetAdjustmentBehavior="never" contentContainerStyle={{ paddingBottom: 130 }}>
        <View style={[s.hero, { backgroundColor: accent(m.accent), paddingTop: insets.top + 56 }]}>
          <Text style={s.heroCode} numberOfLines={1} adjustsFontSizeToFit>{placardCode(m.name)}</Text>
          <Text style={s.heroName}>{m.name}</Text>
          {m.tagline && <Text style={s.heroTag}>{m.tagline}</Text>}
        </View>
        <View style={s.facts}>
          <Fact wide label="Dates" value={dateRange(m.startsOn, m.endsOn).replace(/ \d{4}$/, '')} sub={startsIn(m.startsOn)} />
          <Fact label="Seat" value={rs(m.fee).replace(/^Rs\s*/, "")} sub="rupees" />
          <Fact label="Left" value={m.seatsLeft ? String(m.seatsLeft) : 'Full'} sub={`of ${m.seatsTotal}`} />
        </View>
        <Group header="Where">
          <Row icon="pin" title={m.venue ?? m.city} sub={m.city} />
          {m.host ? <Row icon="people" iconColor="#5B6B66" title={`Hosted by ${m.host}`} /> : null}
        </Group>
        {m.about ? <View style={s.block}><Text style={s.blockHead}>About</Text><Text style={T.body}>{m.about}</Text></View> : null}
        <Group header="Committees">
          {m.committees.map((c) => <Row key={c.id} title={`${c.code} · ${c.name}`} sub={c.topic} value={c.free ? `${c.free} free` : 'Full'} />)}
        </Group>
        {Object.keys(byDay).length > 0 && (
          <Group header="Schedule">
            {Object.entries(byDay).map(([d, items]) => <Row key={d} title={`Day ${d}`} sub={items.map((x) => `${x.startsAt ? x.startsAt.slice(0, 5) + ' ' : ''}${x.title}`).join('\n')} />)}
          </Group>
        )}
        {m.reviews.length > 0 && (
          <Group header={m.rating ? `Reviews · ${m.rating.avg} out of 5` : 'Reviews'}>
            {m.reviews.map((r) => <Row key={r.id} title={r.name} sub={r.body} value={'★'.repeat(r.stars)} />)}
          </Group>
        )}
      </ScrollView>
      <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={{ flex: 1 }}>
          <Text style={s.barPrice}>{rs(m.fee)}</Text>
          <Text style={T.footnote}>per delegate</Text>
        </View>
        <Button title={open ? 'Register' : m.seatsLeft ? 'Registration closed' : 'Sold out'} disabled={!open} style={{ minWidth: 160 }}
          onPress={() => router.push(me ? `/register/${m.slug}` : '/sign-in')} />
      </View>
      {error ? <Pressable onPress={reload}><ErrorText>{error}</ErrorText></Pressable> : null}
    </View>
  );
}

function Fact({ label, value, sub, wide }: { label: string; value: string; sub?: string | null; wide?: boolean }) {
  return <View style={[s.fact, wide && { flex: 1.45 }]}><Text style={T.footnote}>{label}</Text><Text style={s.factValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>{sub ? <Text style={[T.footnote, { color: C.jade, fontWeight: '600' }]}>{sub}</Text> : null}</View>;
}

const s = StyleSheet.create({
  hero: { paddingHorizontal: 20, paddingBottom: 28, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  heroCode: { fontFamily: DISPLAY, fontSize: 96, lineHeight: 100, color: '#fff' },
  heroName: { color: '#fff', fontSize: 28, fontWeight: '700', marginTop: 4 },
  heroTag: { color: 'rgba(255,255,255,0.88)', fontSize: 17, marginTop: 6, lineHeight: 23 },
  facts: { flexDirection: 'row', gap: 10, marginHorizontal: 16, marginTop: -1, paddingTop: 16 },
  fact: { flex: 1, backgroundColor: C.card, borderRadius: 14, padding: 12, gap: 2 },
  factValue: { fontSize: 17, fontWeight: '700', color: C.ink, fontVariant: ['tabular-nums'] },
  block: { marginHorizontal: 16, marginTop: 24, backgroundColor: C.card, borderRadius: 12, padding: 16, gap: 6 },
  blockHead: { ...T.headline },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 12, backgroundColor: C.bg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  barPrice: { fontSize: 20, fontWeight: '700', color: C.ink, fontVariant: ['tabular-nums'] },
});
