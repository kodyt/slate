import { StyleSheet } from 'react-native';

export const colors = {
  bg: '#0B0D10',
  card: '#171A20',
  raised: '#23272F',
  accent: '#C6F64A',
  text: '#FFFFFF',
  muted: '#9CA3AF',
  line: '#2B3038',
  blue: '#A4CBFF',
};

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { color: colors.text, fontSize: 34, fontWeight: '800', letterSpacing: -1.35 },
  heading: { color: colors.text, fontSize: 22, fontWeight: '700', letterSpacing: -0.65 },
  body: { color: colors.text, fontSize: 17, fontWeight: '600', letterSpacing: -0.3 },
  small: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  label: { color: colors.muted, fontWeight: '700', fontSize: 12, letterSpacing: 1.1 },
  panel: { backgroundColor: colors.card, padding: 16, borderRadius: 20, gap: 12 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
});
