import NetInfo from '@react-native-community/netinfo';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { loadVisits } from '../features/visits/visitsThunks';
import { store } from '../store/store';
import { registerBackgroundSync } from './background';
import { online, syncVisits, type SyncMode } from './syncVisits';

export function useVisitSync() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const active = useRef(true);
  const generation = useRef(0);

  const run = useCallback(async function run(mode: SyncMode = 'due') {
    if (!active.current) return;
    const current = ++generation.current;
    clearTimeout(timer.current);
    setBusy(true);
    try {
      const { connected, changed, pullFailed, queue } = await syncVisits(mode);
      if (current !== generation.current || !active.current) return;
      if (changed) void store.dispatch(loadVisits(Date.now()));
      const pending = queue?.pending ?? 0;
      const failed = queue?.failed ?? 0;
      const summary = [
        !connected && 'Offline',
        connected && pullFailed && 'Refresh failed',
        pending > 0 && `${pending} pending`,
        failed > 0 && `${failed} ${failed === 1 ? 'needs' : 'need'} attention`,
      ].filter(Boolean).join(' · ');
      setMessage(summary || (mode === 'immediate' || changed ? 'All visits synced' : ''));
      if (connected && queue?.next != null) {
        const delay = Math.min(2147483647, Math.max(500, queue.next - Date.now()));
        timer.current = setTimeout(run, delay);
      }
    } catch {
      if (current !== generation.current || !active.current) return;
      setMessage('Sync unavailable. Retrying shortly.');
      timer.current = setTimeout(run, 30000);
    } finally {
      if (current === generation.current) setBusy(false);
    }
  }, []);

  useEffect(() => {
    active.current = AppState.currentState !== 'background';
    let wasOnline: boolean | undefined;
    const unsubscribe = NetInfo.addEventListener(state => {
      const connected = online(state);
      const restored = wasOnline === false && connected;
      if (connected !== wasOnline && active.current) void run(restored ? 'immediate' : 'refresh');
      wasOnline = connected;
    });
    const appState = AppState.addEventListener('change', state => {
      active.current = state === 'active';
      if (!active.current) {
        clearTimeout(timer.current);
        return;
      }
      void NetInfo.refresh().then(() => run('refresh')).catch(() => run('refresh'));
    });
    void registerBackgroundSync().catch(() => {
      console.warn('Background sync unavailable. Foreground sync is still active.');
    });
    return () => {
      active.current = false;
      clearTimeout(timer.current);
      unsubscribe();
      appState.remove();
    };
  }, [run]);

  return { run, busy, message };
}
