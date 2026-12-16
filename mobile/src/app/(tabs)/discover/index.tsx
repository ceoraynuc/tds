import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useFetch } from '@/lib/use-fetch';
import type { Mun } from '@/lib/api';
import { C, T, R, DISPLAY, accent } from '@/lib/theme';
import { rs, dateRange, startsIn, placardCode, codeSize } from '@/lib/format';
import { tap } from '@/lib/haptics';
import { Icon } from '@/components/icon';
import { Empty, Loading, ErrorText } from '@/components/ui';

export default function Discover() {
  const [q, setQ] = useState('');
  const [city, setCity] = useState<string | null>(null);
  const { data, error, refreshing, refresh } = useFetch<{ muns: Mun[]; cities: string[] }>('muns');
  const all = data?.muns ?? [];
  const list = useMemo(() => all.filter((m) => (!city || m.city === city) && (!q || `${m.name} ${m.city} ${m.committees.join(' ')}`.toLowerCase().includes(q.toLowerCase()))), [all, q, city]);
  const soon = all.filter((m) => startsIn(m.startsOn)).slice(0, 5);
  const filtering = !!q || !!city;

  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      data={data ? list : []}
      keyExtractor={(m) => m.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.jade} />}
      keyboardDismissMode="on-drag"
      contentContainerStyle={{ paddingBottom: 40 }}
      ListHeaderComponent={
        <View>
          <View style={s.search}>
            <Icon name="search" size={17} color={C.ink3} />
            <TextInput value={q} onChangeText={setQ} placeholder="Conferences, cities, committees" placeholderTextColor={C.ink3} style={s.searchInput} returnKeyType="search" clearButtonMode="while-editing" accessibilityLabel="Search conferences" />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
            {[null, ...(data?.cities ?? [])].map((c) => {
              const on = city === c;
              return <Pressable key={c ?? 'all'} onPress={() => { tap(); setCity(c); }} style={[s.chip, on && s.chipOn]} accessibilityState={{ selected: on }}><Text style={[s.chipText, on && { color: '#fff' }]}>{c ?? 'All cities'}</Text></Pressable>;
            })}
          </ScrollView>
          <ErrorText>{error}</ErrorText>
          {!data && !error && <Loading />}
          {!filtering && soon.length > 0 && (
            <>
              <Text style={s.h}>Starting soon</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={292} decelerationRate="fast" contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
                {soon.map((m) => <Feature key={m.id} m={m} />)}
              </ScrollView>
              <Text style={s.h}>All conferences</Text>
            </>
          )}
          {filtering && data && <Text style={s.h}>{list.length === 1 ? '1 conference' : `${list.length} conferences`}</Text>}
        </View>
      }
      renderItem={({ item }) => <MunRow m={item} />}
      ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
      ListEmptyComponent={data ? <Empty icon="search" title="No conferences match" body="Try another city or a shorter search." /> : undefined}
    />
  );
}

function Feature({ m }: { m: Mun }) {
  return (
      <Pressable style={({ pressed }) => [s.feature, { backgroundColor: accent(m.accent) }, pressed && { opacity: 0.9 }]} onPress={() => { tap(); router.push(`/mun/${m.slug}`); }} accessibilityRole="button" accessibilityLabel={m.name}>
        <Text style={s.featureWhen}>{startsIn(m.startsOn)}</Text>
        <Text style={s.featureCode} numberOfLines={1} adjustsFontSizeToFit>{placardCode(m.name)}</Text>
        <View>
          <Text style={s.featureName} numberOfLines={1}>{m.name}</Text>
          <Text style={s.featureMeta}>{m.city} · {dateRange(m.startsOn, m.endsOn)}</Text>
        </View>
      </Pressable>
  );
}

function MunRow({ m }: { m: Mun }) {
  return (
    <Pressable onPress={() => { tap(); router.push(`/mun/${m.slug}`); }} style={({ pressed }) => [s.row, pressed && { backgroundColor: C.fill }]} accessibilityRole="button" accessibilityLabel={`${m.name}, ${m.city}`}>
      <View style={[s.rowPlate, { backgroundColor: accent(m.accent) }]}><Text style={[s.rowCode, { fontSize: codeSize(placardCode(m.name), 22) }]} numberOfLines={1}>{placardCode(m.name)}</Text></View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={T.headline} numberOfLines={1}>{m.name}</Text>
        <Text style={T.subhead} numberOfLines={1}>{m.city} · {dateRange(m.startsOn, m.endsOn)}</Text>
        <View style={s.rowFoot}>
          <Text style={s.fee}>{rs(m.fee)}</Text>
          <Text style={[T.footnote, m.seatsLeft < 10 && { color: C.amber, fontWeight: '600' }]}>{m.registrationOpen ? (m.seatsLeft ? `${m.seatsLeft} seats left` : 'Full') : 'Closed'}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginTop: 4, height: 40, paddingHorizontal: 10, borderRadius: 11, backgroundColor: C.fill },
  searchInput: { flex: 1, fontSize: 17, color: C.ink, height: 40, outlineStyle: 'none' } as object,
  chips: { gap: 8, paddingHorizontal: 16, paddingVertical: 14 },
  chip: { paddingHorizontal: 14, height: 34, borderRadius: 17, backgroundColor: C.card, justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  chipText: { fontSize: 15, fontWeight: '600', color: C.ink },
  h: { ...T.title3, marginHorizontal: 16, marginTop: 14, marginBottom: 12 },
  feature: { width: 280, height: 176, borderRadius: 20, padding: 16, justifyContent: 'space-between' },
  featureWhen: { color: 'rgba(255,255,255,0.9)', fontSize: 13, fontWeight: '600' },
  featureCode: { fontFamily: DISPLAY, fontSize: 54, color: '#fff', lineHeight: 58 },
  featureName: { color: '#fff', fontSize: 17, fontWeight: '600' },
  featureMeta: { color: 'rgba(255,255,255,0.85)', fontSize: 14 },
  row: { flexDirection: 'row', gap: 14, alignItems: 'center', marginHorizontal: 16, padding: 12, borderRadius: R.card, backgroundColor: C.card },
  rowPlate: { width: 64, height: 64, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  rowCode: { fontFamily: DISPLAY, color: '#fff', fontSize: 21 },
  rowFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  fee: { fontSize: 15, fontWeight: '600', color: C.ink, fontVariant: ['tabular-nums'] },
});
