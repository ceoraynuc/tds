import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { C, T } from '@/lib/theme';
import { success, warn } from '@/lib/haptics';
import { Icon } from '@/components/icon';
import { Button } from '@/components/ui';

type Result = { ok: true; already: boolean; name: string; institution: string | null; committee: string | null; portfolio: string | null; mun: string } | { ok: false; message: string };

export default function Scan() {
  const [perm, ask] = useCameraPermissions();
  const insets = useSafeAreaInsets();
  const [res, setRes] = useState<Result | null>(null);
  const [code, setCode] = useState('');
  const busy = useRef(false);

  const check = async (value: string) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const r = await api<{ result: Omit<Extract<Result, { ok: true }>, 'ok'> }>('checkin', { body: { code: value } });
      if (r.result.already) warn(); else success();
      setRes({ ok: true, ...r.result });
    } catch (e) { warn(); setRes({ ok: false, message: (e as Error).message }); }
    setTimeout(() => { busy.current = false; }, 1500);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#000' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ flex: 1 }}>
        {perm?.granted ? (
          <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={({ data }) => check(data)} />
        ) : (
          <View style={s.ask}>
            <Icon name="scan" size={44} color="#fff" />
            <Text style={[T.title3, { color: '#fff', textAlign: 'center' }]}>Scan passes with the camera</Text>
            <Text style={[T.subhead, { color: '#C9D2CE', textAlign: 'center' }]}>Or type the code printed under the QR below.</Text>
            {perm?.canAskAgain !== false && <Button title="Allow camera" onPress={ask} style={{ marginTop: 8, minWidth: 180 }} />}
          </View>
        )}
        <View pointerEvents="none" style={s.frameWrap}><View style={s.frame} /></View>
      </View>
      <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        {res && (
          <Pressable onPress={() => setRes(null)} style={[s.result, { backgroundColor: !res.ok ? C.redSoft : res.already ? C.amberSoft : C.jadeSoft }]} accessibilityLiveRegion="polite">
            <Icon name={!res.ok ? 'x' : res.already ? 'clock' : 'check'} size={30} color={!res.ok ? C.red : res.already ? C.amber : C.jade} />
            <View style={{ flex: 1 }}>
              {res.ok ? <>
                <Text style={T.headline}>{res.already ? `${res.name} is already checked in` : `${res.name} is checked in`}</Text>
                <Text style={T.subhead}>{[res.committee && `${res.committee} · ${res.portfolio}`, res.institution].filter(Boolean).join(' · ') || res.mun}</Text>
              </> : <Text style={T.headline}>{res.message}</Text>}
            </View>
          </Pressable>
        )}
        <View style={s.manual}>
          <TextInput value={code} onChangeText={(v) => setCode(v.toUpperCase())} placeholder="TDS-XXXXXXXXXX" placeholderTextColor="#8C9A95" autoCapitalize="characters" style={s.input} accessibilityLabel="Pass code" onSubmitEditing={() => check(code)} />
          <Button title="Check in" onPress={() => check(code)} disabled={code.length < 6} style={{ height: 46 }} />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
const s = StyleSheet.create({
  ask: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 32 },
  frameWrap: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  frame: { width: 240, height: 240, borderRadius: 28, borderWidth: 3, borderColor: 'rgba(255,255,255,0.85)' },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, gap: 12 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14 },
  manual: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  input: { flex: 1, minWidth: 0, height: 46, borderRadius: 12, backgroundColor: C.card, paddingHorizontal: 14, fontSize: 17, letterSpacing: 1, color: C.ink, outlineStyle: 'none' } as object,
});
