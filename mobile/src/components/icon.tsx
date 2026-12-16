import { Platform, type ColorValue } from 'react-native';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { C } from '@/lib/theme';

/** SF Symbols on iOS and Material icons elsewhere, so each platform gets its own icon language. */
const MAP = {
  search: ['magnifyingglass', 'search'],
  heart: ['heart', 'favorite-border'],
  heartFill: ['heart.fill', 'favorite'],
  chevron: ['chevron.right', 'chevron-right'],
  calendar: ['calendar', 'event'],
  pin: ['mappin.and.ellipse', 'place'],
  people: ['person.2', 'groups'],
  ticket: ['ticket', 'confirmation-number'],
  card: ['creditcard', 'credit-card'],
  wallet: ['wallet.bifold', 'account-balance-wallet'],
  bank: ['building.columns', 'account-balance'],
  check: ['checkmark.circle.fill', 'check-circle'],
  clock: ['clock', 'schedule'],
  x: ['xmark.circle.fill', 'cancel'],
  close: ['xmark', 'close'],
  scan: ['qrcode.viewfinder', 'qr-code-scanner'],
  bell: ['bell', 'notifications-none'],
  chat: ['bubble.left.and.bubble.right', 'forum'],
  send: ['arrow.up.circle.fill', 'send'],
  receipt: ['doc.text', 'receipt-long'],
  help: ['questionmark.circle', 'help-outline'],
  out: ['rectangle.portrait.and.arrow.right', 'logout'],
  star: ['star.fill', 'star'],
  globe: ['safari', 'public'],
  info: ['info.circle', 'info-outline'],
} as const;
export type IconName = keyof typeof MAP;

export function Icon({ name, size = 22, color = C.ink2 }: { name: IconName; size?: number; color?: ColorValue }) {
  const [sf, md] = MAP[name];
  if (Platform.OS === 'ios') return <SymbolView name={sf as SFSymbol} size={size} tintColor={color as string} resizeMode="scaleAspectFit" style={{ width: size, height: size }} />;
  return <MaterialIcons name={md as keyof typeof MaterialIcons.glyphMap} size={size} color={color as string} />;
}
