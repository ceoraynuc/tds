import { FlatList, RefreshControl, View } from 'react-native';
import { useFetch } from '@/lib/use-fetch';
import type { Payment } from '@/lib/api';
import { C } from '@/lib/theme';
import { rs, ago } from '@/lib/format';
import { Empty, Loading, Pill, Row, st } from '@/components/ui';

const TONE: Record<string, ['ok' | 'warn' | 'bad' | 'neutral', string]> = { paid: ['ok', 'Paid'], pending: ['warn', 'Being checked'], initiated: ['neutral', 'Not finished'], declined: ['bad', 'Declined'], timeout: ['bad', 'Timed out'], refunded: ['neutral', 'Refunded'] };

export default function Payments() {
  const { data, refreshing, refresh } = useFetch<{ payments: Payment[] }>('payments');
  if (!data) return <Loading />;
  return (
    <FlatList data={data.payments} keyExtractor={(p) => p.id} contentContainerStyle={{ padding: 16 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.jade} />}
      ListEmptyComponent={<Empty icon="receipt" title="No payments yet" />}
      ItemSeparatorComponent={() => <View style={st.sep} />}
      renderItem={({ item: p, index }) => (
        <View style={[{ backgroundColor: C.card }, index === 0 && { borderTopLeftRadius: 12, borderTopRightRadius: 12 }, index === data.payments.length - 1 && { borderBottomLeftRadius: 12, borderBottomRightRadius: 12 }]}>
          <Row title={p.mun} sub={`${rs(p.amount)} · ${p.receiptNo ?? p.method.replace('_', ' ')} · ${ago(p.createdAt)}`} right={<Pill tone={(TONE[p.status] ?? TONE.initiated)[0]}>{(TONE[p.status] ?? TONE.initiated)[1]}</Pill>} />
        </View>
      )} />
  );
}
