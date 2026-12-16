import { Platform } from 'react-native';

/** One palette for both platforms, taken from the website so the brand reads the same everywhere. */
export const C = {
  bg: '#F4F6F2',
  card: '#FFFFFF',
  ink: '#12231F',
  ink2: '#3D4F4A',
  ink3: '#6B7A75',
  line: '#DFE5DF',
  fill: '#E9EEE8',
  jade: '#0D7A5B',
  jadeSoft: '#E3F1EB',
  red: '#B3261E',
  redSoft: '#FBE9E7',
  amber: '#8A5A00',
  amberSoft: '#FBF1DC',
} as const;

export const ACCENT: Record<string, string> = { jade: '#0D7A5B', marigold: '#C77700', kite: '#B8432F', sky: '#1F6FA8' };
export const accent = (a?: string | null) => ACCENT[a ?? 'jade'] ?? ACCENT.jade;

export const DISPLAY = 'BigShoulders';
/** System text on each platform: SF Pro on iOS, Roboto on Android. */
export const T = {
  largeTitle: { fontSize: 34, fontWeight: '700' as const, letterSpacing: Platform.OS === 'ios' ? 0.37 : 0, color: C.ink },
  title2: { fontSize: 22, fontWeight: '700' as const, color: C.ink },
  title3: { fontSize: 20, fontWeight: '600' as const, color: C.ink },
  headline: { fontSize: 17, fontWeight: '600' as const, color: C.ink },
  body: { fontSize: 17, color: C.ink, lineHeight: 23 },
  callout: { fontSize: 16, color: C.ink2, lineHeight: 21 },
  subhead: { fontSize: 15, color: C.ink3, lineHeight: 20 },
  footnote: { fontSize: 13, color: C.ink3, lineHeight: 18 },
  section: { fontSize: 13, color: C.ink3, fontWeight: '500' as const },
};
export const R = { card: 16, row: 12, button: 14 };
