import { Children, Fragment, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { C, R, T, DISPLAY, accent } from '@/lib/theme';
import { placardCode } from '@/lib/format';
import { tap } from '@/lib/haptics';
import { Icon, type IconName } from './icon';

/** The TDS signature: a coloured plate with the conference's short code, like a delegate's country placard. */
export function Plate({ name, accentKey, size = 'md', style }: { name: string; accentKey?: string; size?: 'sm' | 'md' | 'lg'; style?: StyleProp<ViewStyle> }) {
  const s = { sm: [52, 52, 17], md: [76, 76, 24], lg: [0, 150, 52] }[size];
  return (
    <View style={[st.plate, { backgroundColor: accent(accentKey), height: s[1] }, s[0] ? { width: s[0] } : { alignSelf: 'stretch' }, style]}>
      <Text style={[st.plateCode, { fontSize: s[2] }]} numberOfLines={1} adjustsFontSizeToFit>{placardCode(name)}</Text>
    </View>
  );
}

export function Group({ header, footer, children }: { header?: string; footer?: ReactNode; children: ReactNode }) {
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View style={st.groupWrap}>
      {header && <Text style={st.groupHead}>{header}</Text>}
      <View style={st.group}>
        {items.map((c, i) => <Fragment key={i}>{i > 0 && <View style={st.sep} />}{c}</Fragment>)}
      </View>
      {footer && <Text style={st.groupFoot}>{footer}</Text>}
    </View>
  );
}

export function Row({ title, sub, value, icon, iconColor, onPress, chevron = !!onPress, right, destructive }: {
  title: string; sub?: string | null; value?: string | null; icon?: IconName; iconColor?: string; onPress?: () => void; chevron?: boolean; right?: ReactNode; destructive?: boolean;
}) {
  const inner = (
    <View style={st.row}>
      {icon && <View style={[st.rowIcon, { backgroundColor: iconColor ?? C.jade }]}><Icon name={icon} size={17} color="#fff" /></View>}
      <View style={{ flex: 1 }}>
        <Text style={[T.body, destructive && { color: C.red }]} numberOfLines={1}>{title}</Text>
        {sub ? <Text style={T.footnote} numberOfLines={2}>{sub}</Text> : null}
      </View>
      {value ? <Text style={[T.body, { color: C.ink3 }]} numberOfLines={1}>{value}</Text> : null}
      {right}
      {chevron && <Icon name="chevron" size={14} color="#B3BCB8" />}
    </View>
  );
  if (!onPress) return inner;
  return <Pressable onPress={() => { tap(); onPress(); }} style={({ pressed }) => pressed && { backgroundColor: C.fill }} accessibilityRole="button">{inner}</Pressable>;
}

export function Button({ title, onPress, kind = 'primary', loading, disabled, icon, style }: {
  title: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'plain'; loading?: boolean; disabled?: boolean; icon?: IconName; style?: StyleProp<ViewStyle>;
}) {
  const fg = kind === 'primary' ? '#fff' : C.jade;
  return (
    <Pressable accessibilityRole="button" disabled={disabled || loading} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [st.btn, kind === 'primary' && { backgroundColor: C.jade }, kind === 'secondary' && { backgroundColor: C.jadeSoft }, kind === 'plain' && st.btnPlain, (pressed || disabled) && { opacity: disabled ? 0.45 : 0.75 }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : <>{icon && <Icon name={icon} size={18} color={fg} />}<Text style={[st.btnText, { color: fg }]}>{title}</Text></>}
    </Pressable>
  );
}

export function Pill({ tone = 'neutral', children }: { tone?: 'ok' | 'warn' | 'bad' | 'neutral'; children: ReactNode }) {
  const c = { ok: [C.jadeSoft, C.jade], warn: [C.amberSoft, C.amber], bad: [C.redSoft, C.red], neutral: [C.fill, C.ink2] }[tone];
  return <View style={[st.pill, { backgroundColor: c[0] }]}><Text style={[st.pillText, { color: c[1] }]}>{children}</Text></View>;
}

export function Empty({ icon, title, body, action }: { icon: IconName; title: string; body?: string; action?: ReactNode }) {
  return (
    <View style={st.empty}>
      <View style={st.emptyIcon}><Icon name={icon} size={30} color={C.jade} /></View>
      <Text style={[T.title3, { textAlign: 'center' }]}>{title}</Text>
      {body && <Text style={[T.subhead, { textAlign: 'center', maxWidth: 300 }]}>{body}</Text>}
      {action}
    </View>
  );
}

export function Loading() { return <View style={st.empty}><ActivityIndicator color={C.jade} /></View>; }
export function ErrorText({ children }: { children: ReactNode }) { return children ? <Text style={st.err} accessibilityRole="alert">{children}</Text> : null; }

export const st = StyleSheet.create({
  plate: { borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  plateCode: { fontFamily: DISPLAY, color: '#fff', letterSpacing: 0.5 },
  groupWrap: { marginHorizontal: 16, marginTop: 24 },
  groupHead: { ...T.section, marginLeft: 16, marginBottom: 7, textTransform: 'none' },
  groupFoot: { ...T.footnote, marginHorizontal: 16, marginTop: 7 },
  group: { backgroundColor: C.card, borderRadius: R.row, overflow: 'hidden' },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: C.line, marginLeft: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 50 },
  rowIcon: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  btn: { height: 52, borderRadius: R.button, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, paddingHorizontal: 20 },
  btnPlain: { height: 44, paddingHorizontal: 8 },
  btnText: { fontSize: 17, fontWeight: '600' },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' },
  pillText: { fontSize: 13, fontWeight: '600' },
  empty: { alignItems: 'center', justifyContent: 'center', gap: 10, padding: 32, paddingTop: 80 },
  emptyIcon: { width: 64, height: 64, borderRadius: 20, backgroundColor: C.jadeSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  err: { color: C.red, fontSize: 15, marginHorizontal: 16, marginTop: 12 },
});
