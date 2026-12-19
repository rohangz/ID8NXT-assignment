import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { BrandMark, Button } from '../design/components';
import { colors, space, type } from '../design/theme';
import { ShopIllustration } from './ShopIllustration';

export function TodayScreen({ onLog }: { onLog: () => void }) {
  const [today, setToday] = useState(() => new Date());

  useEffect(() => {
    const midnight = new Date(today);
    midnight.setHours(24, 0, 0, 0);
    const timer = setTimeout(() => setToday(new Date()), midnight.getTime() - Date.now());
    return () => clearTimeout(timer);
  }, [today]);

  return (
    <View style={styles.screen}>
      <ScrollView focusable={false} contentContainerStyle={styles.content}>
        <View style={styles.brand}>
          <BrandMark />
          <Text style={type.label}>Field Visits</Text>
        </View>
        <Text accessibilityRole="header" style={type.title}>Today’s visits</Text>
        <Text style={type.body}>
          {today.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
        </Text>
        <View style={styles.empty}>
          <ShopIllustration />
          <Text style={type.heading}>No visits yet</Text>
          <Text style={[type.body, styles.hint]}>Your first shop visit of the day will appear here.</Text>
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Button label="Log a visit" icon="plus" onPress={onLog} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: space.xl },
  content: { flexGrow: 1, paddingTop: space.lg, gap: space.xs },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.lg },
  empty: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingVertical: space.xxl, gap: space.md,
  },
  hint: { textAlign: 'center', maxWidth: 255 },
  footer: { paddingVertical: space.lg, borderTopWidth: 1, borderColor: colors.line },
});
