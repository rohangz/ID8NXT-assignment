import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Linking, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { Button } from '../design/components';
import { space, type } from '../design/theme';

type Access = 'checking' | 'granted' | 'ask' | 'settings' | 'error';

async function readAccess(request: boolean): Promise<Access> {
  try {
    let permission = await Location.getForegroundPermissionsAsync();
    if (request && !permission.granted && permission.canAskAgain) {
      permission = await Location.requestForegroundPermissionsAsync();
    }
    return permission.granted ? 'granted' : permission.canAskAgain ? 'ask' : 'settings';
  } catch {
    return 'error';
  }
}

export function useLocationAccess() {
  const [access, setAccess] = useState<Access>('checking');
  const checking = useRef<Promise<boolean> | null>(null);

  const check = useCallback((request = false) => {
    checking.current ??= readAccess(request).then(result => {
      checking.current = null;
      setAccess(result);
      return result === 'granted';
    });
    return checking.current;
  }, []);

  useEffect(() => {
    void check(true);
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') void check();
    });
    return () => listener.remove();
  }, [check]);

  return { access, check };
}

export type LocationAccess = ReturnType<typeof useLocationAccess>;

export function LocationPermission({ permission, children }: {
  permission: LocationAccess;
  children: ReactNode;
}) {
  const { access, check } = permission;
  if (access === 'granted') return children;
  if (access === 'checking') return <Button label="Checking location access…" disabled />;

  const settings = access === 'settings';
  return (
    <View style={{ gap: space.sm }}>
      <Text style={type.body} accessibilityRole="alert">
        {access === 'error'
          ? 'Couldn’t check location permission. Please try again.'
          : 'Allow location while using the app to log visits. We check your position only when you save.'}
      </Text>
      <Button
        label={settings ? 'Open settings' : 'Allow location'}
        onPress={() => settings ? Linking.openSettings().catch(() => check()) : check(true)}
      />
    </View>
  );
}
