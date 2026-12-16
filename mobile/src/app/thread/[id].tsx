import { useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFetch } from '@/lib/use-fetch';
import { api, type Message } from '@/lib/api';
import { C, T } from '@/lib/theme';
import { ago } from '@/lib/format';
import { success } from '@/lib/haptics';
import { Icon } from '@/components/icon';
import { Loading, ErrorText } from '@/components/ui';

export default function ThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, reload } = useFetch<{ thread: { title: string }; messages: Message[] }>(`threads/${id}`);
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const list = useRef<FlatList<Message>>(null);
  const send = async () => {
    if (!text.trim()) return;
    setBusy(true); setErr(null);
    try { await api(`threads/${id}/messages`, { body: { body: text.trim() } }); setText(''); success(); await reload(); setTimeout(() => list.current?.scrollToEnd(), 50); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={100}>
      <Stack.Screen options={{ title: data?.thread.title ?? 'Conversation' }} />
      {!data ? <Loading /> : (
        <FlatList ref={list} data={data.messages} keyExtractor={(m) => String(m.id)} contentContainerStyle={{ padding: 16, gap: 8 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
          renderItem={({ item: m }) => (
            <View style={[s.wrap, m.mine && { alignItems: 'flex-end' }]}>
              {!m.mine && <Text style={s.who}>{m.sender ?? 'TDS'}</Text>}
              <View style={[s.bubble, m.mine ? s.mine : s.theirs]}><Text style={[T.body, m.mine && { color: '#fff' }]}>{m.body}</Text></View>
              <Text style={s.time}>{ago(m.createdAt)}</Text>
            </View>
          )} />
      )}
      <ErrorText>{err}</ErrorText>
      <View style={[s.composer, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        <TextInput value={text} onChangeText={setText} placeholder="Message" placeholderTextColor={C.ink3} multiline style={s.input} accessibilityLabel="Message" />
        <Pressable onPress={send} disabled={busy || !text.trim()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Send" style={{ opacity: busy || !text.trim() ? 0.4 : 1 }}>
          <Icon name="send" size={32} color={C.jade} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
const s = StyleSheet.create({
  wrap: { alignItems: 'flex-start', gap: 3 },
  who: { ...T.footnote, marginLeft: 12 },
  bubble: { maxWidth: '82%', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20 },
  mine: { backgroundColor: C.jade, borderBottomRightRadius: 6 },
  theirs: { backgroundColor: C.card, borderBottomLeftRadius: 6 },
  time: { fontSize: 11, color: C.ink3, marginHorizontal: 12 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 8, backgroundColor: C.bg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  input: { flex: 1, minHeight: 38, maxHeight: 120, borderRadius: 19, paddingHorizontal: 14, paddingTop: 9, paddingBottom: 9, fontSize: 17, color: C.ink, backgroundColor: C.card, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line, outlineStyle: 'none' } as object,
});
