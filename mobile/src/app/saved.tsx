import { ScrollView } from 'react-native';
import { router } from 'expo-router';
import { useFetch } from '@/lib/use-fetch';
import type { Mun } from '@/lib/api';
import { rs, dateRange } from '@/lib/format';
import { Empty, Group, Loading, Row } from '@/components/ui';

export default function Saved() {
  const { data } = useFetch<{ muns: Mun[] }>('saved');
  if (!data) return <Loading />;
  if (!data.muns.length) return <Empty icon="heart" title="Nothing saved yet" body="Tap the heart on a conference to keep it here." />;
  return (
    <ScrollView>
      <Group>{data.muns.map((m) => <Row key={m.id} title={m.name} sub={`${m.city} · ${dateRange(m.startsOn, m.endsOn)}`} value={rs(m.fee)} onPress={() => router.push(`/mun/${m.slug}`)} />)}</Group>
    </ScrollView>
  );
}
