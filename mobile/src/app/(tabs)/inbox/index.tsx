import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { useFetch } from '@/lib/use-fetch';
import { api, type Thread, type Notification } from '@/lib/api';
import { C, T } from '@/lib/theme';
import { ago } from '@/lib/format';
import { tap } from '@/lib/haptics';
import { Icon } from '@/components/icon';
import { Button, Empty } from '@/components/ui';

export default function Inbox() {
  const { me, refresh: refreshMe } = useAuth();
  const [tab, setTab] = useState<'messages' | 'updates'>('messages');
  const threads = useFetch<{ threads: Thread[] }>(me ? 'threads' : null);
  const notes = useFetch<{ notifications: Notification[] }>(me ? 'notifications' : null);
  if (!me) return <Empty icon="chat" title="Messages from organisers" body="Sign in to talk to conference teams and TDS support." action={<Button title="Sign in" onPress={() => router.push('/sign-in')} style={{ marginTop: 8, minWidth: 180 }} />} />;
  const cur = tab === 'messages' ? threads : notes;
  const markRead = async () => { await api('notifications/read', { method: 'POST' }).catch(() => {}); notes.reload(); refreshMe(); };

  return (
    <FlatList<Thread | Notification>
      contentInsetAdjustmentBehavior="automatic"
      data={(tab === 'messages' ? threads.data?.threads : notes.data?.notifications) ?? []}
      keyExtractor={(x) => x.id}
      refreshControl={<RefreshControl refreshing={cur.refreshing} onRefresh={cur.refresh} tintColor={C.jade} />}
      ListHeaderComponent={
        <View style={s.seg} accessibilityRole="tablist">
          {(['messages', 'updates'] as const).map((k) => (
            <Pressable key={k} onPress={() => { tap(); setTab(k); if (k === 'updates') markRead(); }} style={[s.segItem, tab === k && s.segOn]} accessibilityRole="tab" accessibilityState={{ selected: tab === k }}>
              <Text style={[s.segText, tab === k && { color: C.ink }]}>{k === 'messages' ? 'Messages' : 'Updates'}</Text>
            </Pressable>
          ))}
        </View>
      }
      ItemSeparatorComponent={() => <View style={s.sep} />}
      ListEmptyComponent={cur.data ? <Empty icon={tab === 'messages' ? 'chat' : 'bell'} title={tab === 'messages' ? 'No conversations yet' : 'You are all caught up'} body={tab === 'messages' ? 'Messages from conference teams appear here.' : 'Payment, seat and schedule updates appear here.'} /> : undefined}
      renderItem={({ item }) => 'kind' in item && 'last' in item ? (
        <Pressable onPress={() => { tap(); router.push(`/thread/${item.id}`); }} style={({ pressed }) => [s.item, pressed && { backgroundColor: C.fill }]}>
          <View style={[s.dot, !item.unread && { backgroundColor: 'transparent' }]} />
          <View style={s.avatar}><Icon name={item.kind === 'support' || item.kind === 'complaint' ? 'help' : 'chat'} size={20} color={C.jade} /></View>
          <View style={{ flex: 1 }}>
            <View style={s.line}><Text style={[T.headline, { flex: 1 }]} numberOfLines={1}>{item.title}</Text><Text style={T.footnote}>{ago(item.lastAt)}</Text></View>
            <Text style={T.subhead} numberOfLines={2}>{item.last ?? 'No messages yet'}</Text>
          </View>
        </Pressable>
      ) : (
        <View style={s.item}>
          <View style={[s.dot, (item as Notification).readAt ? { backgroundColor: 'transparent' } : null]} />
          <View style={[s.avatar, { backgroundColor: C.fill }]}><Icon name="bell" size={20} color={C.ink2} /></View>
          <View style={{ flex: 1 }}>
            <View style={s.line}><Text style={[T.headline, { flex: 1 }]} numberOfLines={2}>{(item as Notification).title}</Text><Text style={T.footnote}>{ago(item.createdAt)}</Text></View>
            {(item as Notification).body ? <Text style={T.subhead}>{(item as Notification).body}</Text> : null}
          </View>
        </View>
      )}
    />
  );
}
const s = StyleSheet.create({
  seg: { flexDirection: 'row', backgroundColor: C.fill, borderRadius: 9, padding: 2, marginHorizontal: 16, marginVertical: 8 },
  segItem: { flex: 1, height: 32, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: C.card, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  segText: { fontSize: 14, fontWeight: '600', color: C.ink2 },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 12, paddingRight: 16, paddingLeft: 6 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: C.jade, marginTop: 17 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.jadeSoft, alignItems: 'center', justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: C.line, marginLeft: 67 },
});
