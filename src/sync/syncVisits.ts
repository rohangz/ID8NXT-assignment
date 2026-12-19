import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { Platform } from 'react-native';
import {
  acknowledgeVisit, installationId, pendingVisits, queueSummary, recordFailure,
  mergeRemoteVisits, type PendingVisit, type RemoteVisit,
} from '../database/visitRepository';

const api = process.env.EXPO_PUBLIC_VISITS_API ||
  (Platform.OS === 'android' ? 'http://10.0.2.2:3030' : 'http://127.0.0.1:3030');

export function online(state: NetInfoState) {
  return state.isConnected === true && state.isInternetReachable !== false;
}

function retryTime(attempt: number, retryAfter: string | null) {
  const delay = Math.min(300000, 5000 * 2 ** attempt);
  const next = Date.now() + Math.round(delay * (0.8 + Math.random() * 0.2));
  if (!retryAfter) return next;
  const requested = /^\d+$/.test(retryAfter)
    ? Date.now() + Number(retryAfter) * 1000 : Date.parse(retryAfter);
  return Number.isFinite(requested) ? Math.max(requested, next) : next;
}

async function upload(visit: PendingVisit, deviceId: string) {
  const { id, shopName, outcome, note, latitude, longitude, visitedAt, createdAt } = visit;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(`${api}/api/v1/visits/${id}`, {
      method: 'PUT',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, deviceId, shopName, outcome, note, latitude, longitude, visitedAt, createdAt }),
    });
    const body = await response.json().catch(() => null);
    if (response.ok && body?.id === id && Number.isSafeInteger(body.syncedAt) && body.syncedAt > 0) {
      return { syncedAt: body.syncedAt as number };
    }
    const permanent = [400, 409, 413, 422].includes(response.status);
    return {
      error: response.ok ? 'INVALID_ACK' : `HTTP_${response.status}`,
      next: permanent ? null : retryTime(visit.retryCount, response.headers.get('Retry-After')),
    };
  } catch {
    return { error: 'NETWORK', next: retryTime(visit.retryCount, null) };
  } finally {
    clearTimeout(timer);
  }
}

async function pullVisits() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(`${api}/api/v1/visits`, {
      signal: controller.signal,
    });
    if (!response.ok) throw new Error('Download failed');
    const { visits } = await response.json();
    if (!Array.isArray(visits) || !visits.every((v: RemoteVisit) =>
      typeof v.id === 'string' && Number.isSafeInteger(v.syncedAt))) {
      throw new Error('Unexpected visit data');
    }
    return await mergeRemoteVisits(visits);
  } finally {
    clearTimeout(timer);
  }
}

export type SyncMode = 'due' | 'refresh' | 'immediate';

async function drain(mode: SyncMode) {
  let connected = online(await NetInfo.fetch());
  let changed = false;
  let pullFailed = false;
  if (connected) {
    const visits = await pendingVisits(Date.now(), mode === 'immediate');
    const deviceId = visits.length ? await installationId() : '';
    for (const visit of visits) {
      connected = online(await NetInfo.fetch());
      if (!connected) break;
      const result = await upload(visit, deviceId);
      if (result.syncedAt !== undefined) {
        await acknowledgeVisit(visit, result.syncedAt);
      } else {
        connected = online(await NetInfo.fetch());
        if (!connected) break;
        await recordFailure(visit, result.error, result.next);
      }
      changed = true;
    }
    if (connected && mode !== 'due') {
      try {
        changed = await pullVisits() || changed;
      } catch {
        pullFailed = true;
      }
    }
  }
  return { connected, changed, pullFailed, queue: await queueSummary() };
}

// Foreground and OS tasks share one worker. Recheck if a save arrived mid-upload.
let running: Promise<Awaited<ReturnType<typeof drain>>> | undefined;
let queued: SyncMode | undefined;

async function runQueue(mode: SyncMode) {
  let changed = false;
  let pullFailed = false;
  try {
    while (true) {
      const result = await drain(mode);
      changed ||= result.changed;
      if (mode !== 'due') pullFailed = result.pullFailed;
      if (!queued) return { ...result, changed, pullFailed };
      mode = queued;
      queued = undefined;
    }
  } finally {
    queued = undefined;
    running = undefined;
  }
}

export function syncVisits(mode: SyncMode = 'due') {
  if (!running) {
    running = runQueue(mode);
    return running;
  }
  // A routine retry must never downgrade a queued manual refresh.
  if (!queued || mode === 'immediate' || (mode === 'refresh' && queued === 'due')) {
    queued = mode;
  }
  return running;
}
