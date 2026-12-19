import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, radius, space, type } from './theme';

export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <View style={[styles.mark, { width: size, height: size, borderRadius: size * 0.3 }]}>
      <Svg width="65%" height="65%" viewBox="0 0 24 24">
        <Path d="M12 23C10 20 3 14 3 10a9 9 0 1 1 18 0c0 4-7 10-9 13Z" fill={colors.accent} />
        <Circle cx="12" cy="10" r="3.5" fill={colors.primary} />
      </Svg>
    </View>
  );
}

type ButtonProps = {
  label: string;
  icon?: 'plus' | 'back';
} & ({ disabled: true } | { disabled?: false; onPress: () => void });

export function Button(props: ButtonProps) {
  const back = props.icon === 'back';
  const color = back ? colors.primary : props.disabled ? colors.muted : colors.surface;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      disabled={props.disabled}
      onPress={props.disabled ? undefined : props.onPress}
      style={({ pressed }) => [
        styles.button,
        back && styles.back,
        pressed && { backgroundColor: back ? colors.tint : colors.pressed },
        props.disabled && { backgroundColor: colors.line },
      ]}
    >
      {props.icon && (
        <Svg width={22} height={22} viewBox="0 0 24 24">
          <Path d={back ? 'M20 12H4m7-7-7 7 7 7' : 'M12 4v16M4 12h16'}
            stroke={back ? color : colors.accent} strokeWidth={2.4}
            strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
      )}
      {!back && <Text style={[type.label, { color }]}>{props.label}</Text>}
    </Pressable>
  );
}

export function Field({ label, ...input }: TextInputProps & { label: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={type.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.placeholder}
        {...input}
        accessibilityLabel={label}
        onFocus={event => { setFocused(true); input.onFocus?.(event); }}
        onBlur={event => { setFocused(false); input.onBlur?.(event); }}
        style={[styles.input, input.multiline && styles.multiline,
          focused && { borderColor: colors.primary }, input.style]}
      />
    </View>
  );
}

export function SyncBadge({ synced, failed }: { synced: boolean; failed?: boolean }) {
  const color = synced ? colors.primary : colors.pending;
  return (
    <View style={[styles.badge, { backgroundColor: synced ? colors.tint : colors.pendingTint }]}>
      <Text style={[type.caption, { color }]}>{synced ? 'Synced' : failed ? 'Needs attention' : 'Pending sync'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  button: {
    minHeight: 56, padding: space.md, backgroundColor: colors.primary,
    borderRadius: radius.md, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: space.sm,
  },
  back: { width: 48, minHeight: 48, backgroundColor: colors.surface, borderRadius: radius.pill },
  field: { gap: space.sm },
  input: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
    borderRadius: radius.sm, padding: space.lg, fontSize: 16, color: colors.ink,
  },
  multiline: { minHeight: 120, textAlignVertical: 'top' },
  badge: {
    alignSelf: 'flex-start', paddingHorizontal: space.md, paddingVertical: space.xs,
    borderRadius: radius.pill,
  },
});
