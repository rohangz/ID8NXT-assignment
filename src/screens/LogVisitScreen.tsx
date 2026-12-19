import { useEffect, useState } from 'react';
import {
  BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { Button, Field } from '../design/components';
import { colors, radius, space, type } from '../design/theme';

import { outcomes, type Outcome } from '../features/visits/visit';
import { clearSaveError } from '../features/visits/visitsSlice';
import { saveVisit } from '../features/visits/visitsThunks';
import { useAppDispatch, useAppSelector } from '../store/store';

const choices = Object.keys(outcomes) as Outcome[];

export function LogVisitScreen({ onBack }: { onBack: () => void }) {
  const dispatch = useAppDispatch();
  const { saving, saveFailed } = useAppSelector(state => state.visits);
  const [shopName, setShopName] = useState('');
  const [note, setNote] = useState('');
  const [outcome, setOutcome] = useState<Outcome>();
  const valid = shopName.trim() && outcome && (outcome !== 'OTHER' || note.trim());

  async function submit() {
    if (!valid || !outcome || saving) return;
    const result = await dispatch(saveVisit({ shopName, outcome, note }));
    if (saveVisit.fulfilled.match(result)) onBack();
  }

  useEffect(() => () => { dispatch(clearSaveError()); }, [dispatch]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!saving) onBack();
      return true;
    });
    return () => subscription.remove();
  }, [onBack, saving]);

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView focusable={false} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Button label="Back to today’s visits" icon="back" onPress={() => { if (!saving) onBack(); }} />
        <Text accessibilityRole="header" style={type.title}>Log a visit</Text>
        <Field label="Shop name" placeholder="Enter shop name" autoCapitalize="words"
          editable={!saving} value={shopName} onChangeText={setShopName} />
        <View style={styles.group}>
          <Text style={type.label}>Outcome</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel="Outcome" style={styles.options}>
            {choices.map(item => {
              const selected = item === outcome;
              return (
                <Pressable
                  key={item}
                  disabled={saving}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => setOutcome(item)}
                  style={[styles.option, selected && styles.selected]}
                >
                  <View style={[styles.radio, selected && styles.checked]} />
                  <Text style={[type.body, styles.optionText]}>{outcomes[item]}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <Field label={outcome === 'OTHER' ? 'Note (required)' : 'Note (optional)'}
          placeholder="Add details about the visit" multiline editable={!saving}
          value={note} onChangeText={setNote} />
        <View style={styles.footer}>
          {saveFailed && (
            <Text accessibilityRole="alert" style={styles.error}>
              Couldn’t save on this phone. Check available storage and try again.
            </Text>
          )}
          {valid && !saving
            ? <Button label="Save visit" onPress={submit} />
            : <Button label={saving ? 'Saving…' : 'Save visit'} disabled />}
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
  error: { ...type.body, color: colors.pending },
});
