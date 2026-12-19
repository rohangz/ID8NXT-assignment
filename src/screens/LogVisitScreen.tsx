import { useEffect, useState } from 'react';
import {
  BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { Button, Field } from '../design/components';
import { colors, radius, space, type } from '../design/theme';

const outcomes = ['Order placed', 'Follow up', 'No order', 'Shop closed'] as const;

export function LogVisitScreen({ onBack }: { onBack: () => void }) {
  const [outcome, setOutcome] = useState<typeof outcomes[number]>();

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => subscription.remove();
  }, [onBack]);

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView focusable={false} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Button label="Back to today’s visits" icon="back" onPress={onBack} />
        <Text accessibilityRole="header" style={type.title}>Log a visit</Text>
        <Field label="Shop name" placeholder="Enter shop name" autoCapitalize="words" />
        <View style={styles.group}>
          <Text style={type.label}>Outcome</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel="Outcome" style={styles.options}>
            {outcomes.map(item => {
              const selected = item === outcome;
              return (
                <Pressable
                  key={item}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => setOutcome(item)}
                  style={[styles.option, selected && styles.selected]}
                >
                  <View style={[styles.radio, selected && styles.checked]} />
                  <Text style={[type.body, styles.optionText]}>{item}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <Field label="Note (optional)" placeholder="Add details about the visit" multiline />
        <View style={styles.footer}>
          <Text style={[type.caption, styles.preview]}>Preview only. Changes won’t be saved.</Text>
          <Button label="Save visit" disabled />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: space.xl, paddingVertical: space.lg, gap: space.xl },
  group: { gap: space.sm },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, width: '48%',
    minHeight: 52, padding: space.md, backgroundColor: colors.surface,
    borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line,
  },
  optionText: { flex: 1, color: colors.ink },
  selected: { backgroundColor: colors.tint, borderColor: colors.primary },
  radio: { width: 18, height: 18, borderWidth: 1, borderColor: colors.muted, borderRadius: 9 },
  checked: { borderWidth: 5, borderColor: colors.primary },
  footer: { marginTop: 'auto', gap: space.sm },
  preview: { textAlign: 'center' },
});
