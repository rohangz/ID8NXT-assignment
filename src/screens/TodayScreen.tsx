import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { BrandMark, Button, SyncBadge } from '../design/components';
import { colors, radius, space, type } from '../design/theme';
import { outcomes, type Visit } from '../features/visits/visit';
import { loadVisits } from '../features/visits/visitsThunks';
import { useAppDispatch, useAppSelector } from '../store/store';
import { LocationPermission, type LocationAccess } from '../location/LocationPermission';
import type { useVisitSync } from '../sync/useVisitSync';
import { ShopIllustration } from './ShopIllustration';

function VisitCard({ visit }: { visit: Visit }) {
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={[type.label, styles.name]}>{visit.shopName}</Text>
        <Text style={type.caption}>
          {new Date(visit.visitedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
        </Text>
      </View>
      {visit.note && <Text style={type.body}>{visit.note}</Text>}
      <Text style={type.caption}>
        {visit.latitude !== null && visit.longitude !== null
          ? `Location · ${visit.latitude.toFixed(5)}, ${visit.longitude.toFixed(5)}`
          : 'Location unavailable'}
      </Text>
      <View style={styles.row}>
        <Text style={[type.caption, styles.name]}>{outcomes[visit.outcome]}</Text>
        <SyncBadge synced={visit.syncStatus === 'SYNCED'} failed={visit.syncStatus === 'FAILED'} />
      </View>
    </View>
  );
}

type TodayProps = {
  onLog: () => void;
  permission: LocationAccess;
  sync: ReturnType<typeof useVisitSync>;
};

export function TodayScreen({ onLog, permission, sync }: TodayProps) {
  const [today, setToday] = useState(() => new Date());
  const dispatch = useAppDispatch();
  const { items, loadState } = useAppSelector(state => state.visits);

  useEffect(() => {
    dispatch(loadVisits(today.getTime()));
    const midnight = new Date(today);
    midnight.setHours(24, 0, 0, 0);
    const refresh = () => setToday(new Date());
    const timer = setTimeout(refresh, midnight.getTime() - Date.now());
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [today, dispatch]);

  return (
    <View style={styles.screen}>
      <View style={styles.brand}>
        <BrandMark />
        <Text style={type.label}>Field Visits</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy: sync.busy, disabled: sync.busy }}
          style={styles.sync}
          disabled={sync.busy}
          onPress={() => sync.run('immediate')}
        >
          <Text style={type.label}>{sync.busy ? 'Syncing…' : 'Sync now'}</Text>
        </Pressable>
      </View>
      <Text accessibilityRole="header" style={type.title}>Today’s visits</Text>
      <Text style={type.body}>
        {today.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
      </Text>
      {sync.message ? (
        <Text accessibilityLiveRegion="polite" style={type.caption}>{sync.message}</Text>
      ) : null}
      {loadState === 'error' ? (
        <View style={styles.empty}>
          <Text accessibilityRole="alert" style={type.body}>Couldn’t load visits from this phone.</Text>
          <Button label="Try again" onPress={() => setToday(new Date())} />
        </View>
      ) : loadState !== 'ready' ? (
        <ActivityIndicator style={styles.empty} color={colors.primary} />
      ) : (
        <FlatList
          data={items}
          refreshing={sync.busy}
          onRefresh={() => sync.run('immediate')}
          focusable={false}
          contentContainerStyle={styles.content}
          renderItem={({ item }) => <VisitCard visit={item} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <ShopIllustration />
              <Text style={type.heading}>No visits yet</Text>
              <Text style={[type.body, styles.hint]}>Your first shop visit of the day will appear here.</Text>
            </View>
          }
        />
      )}
      <View style={styles.footer}>
        <LocationPermission permission={permission}>
          <Button label="Log a visit" icon="plus" onPress={onLog} />
        </LocationPermission>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: space.xl, paddingTop: space.lg, gap: space.xs },
  content: { flexGrow: 1, paddingVertical: space.lg, gap: space.md },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.lg },
  sync: {
    marginLeft: 'auto', minHeight: 44, justifyContent: 'center', paddingHorizontal: space.lg,
    backgroundColor: colors.tint, borderRadius: radius.pill,
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
  hint: { textAlign: 'center', maxWidth: 255 },
  footer: { paddingVertical: space.lg, borderTopWidth: 1, borderColor: colors.line },
  card: {
    padding: space.lg, gap: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.line,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  name: { flex: 1, minWidth: 100 },
});
