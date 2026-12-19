import { StyleSheet } from 'react-native';

export const colors = {
  canvas: '#F7F8F2',
  surface: '#FFFFFF',
  ink: '#103D36',
  muted: '#50665E',
  primary: '#104D42',
  pressed: '#09372F',
  accent: '#D6F784',
  tint: '#E5F1E9',
  line: '#CDD9D2',
  placeholder: '#687973',
  pending: '#804700',
  pendingTint: '#FFF0CC',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 10, md: 16, pill: 100 };

export const type = StyleSheet.create({
  title: { fontSize: 34, fontWeight: '800', letterSpacing: -1, color: colors.ink },
  heading: { fontSize: 23, fontWeight: '700', letterSpacing: -0.5, color: colors.ink },
  body: { fontSize: 16, lineHeight: 23, color: colors.muted },
  label: { fontSize: 16, fontWeight: '600', color: colors.ink },
  caption: { fontSize: 14, lineHeight: 20, color: colors.muted },
});
