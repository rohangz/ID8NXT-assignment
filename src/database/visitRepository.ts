import { randomUUID } from 'expo-crypto';
import type { Visit, VisitDraft } from '../features/visits/visit';
import { getDatabase } from './database';

export async function insertVisit(draft: VisitDraft): Promise<Visit> {
  const db = await getDatabase();
  const now = Date.now();
  const visit: Visit = {
    id: randomUUID(),
    shopName: draft.shopName.trim(),
    outcome: draft.outcome,
    note: draft.note.trim() || null,
    latitude: draft.location?.latitude ?? null,
    longitude: draft.location?.longitude ?? null,
    visitedAt: now,
    createdAt: now,
    syncedAt: null,
    syncStatus: 'PENDING',
  };
  await db.runAsync(
    `INSERT INTO visits
       (id, shop_name, outcome, note, latitude, longitude, visited_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    visit.id, visit.shopName, visit.outcome, visit.note, visit.latitude,
    visit.longitude, visit.visitedAt, visit.createdAt,
  );
  return visit;
}

const visitColumns = `id, shop_name AS shopName, outcome, note, latitude, longitude,
  visited_at AS visitedAt, created_at AS createdAt, sync_status AS syncStatus, synced_at AS syncedAt`;

export async function listVisitsForDay(timestamp: number): Promise<Visit[]> {
  const start = new Date(timestamp);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);

  const db = await getDatabase();
  return db.getAllAsync<Visit>(
    `SELECT ${visitColumns}
       FROM visits
      WHERE visited_at >= ? AND visited_at < ?
      ORDER BY visited_at DESC, rowid DESC`,
    start.getTime(), end.getTime(),
  );
}

export type PendingVisit = Visit & { retryCount: number };

export async function pendingVisits(now: number, force: boolean) {
  const db = await getDatabase();
  return db.getAllAsync<PendingVisit>(
    `SELECT ${visitColumns}, retry_count AS retryCount FROM visits
     WHERE sync_status = 'PENDING' AND synced_at IS NULL
       AND (? = 1 OR next_retry_at IS NULL OR next_retry_at <= ?)
     ORDER BY visited_at, rowid`,
    Number(force), now,
  );
}

export async function queueSummary() {
  const db = await getDatabase();
  return db.getFirstAsync<{ pending: number; failed: number; next: number | null }>(
    `SELECT count(*) FILTER (WHERE sync_status = 'PENDING') AS pending,
            count(*) FILTER (WHERE sync_status = 'FAILED') AS failed,
            min(coalesce(next_retry_at, 0)) FILTER (WHERE sync_status = 'PENDING') AS next
     FROM visits WHERE synced_at IS NULL`,
  );
}

export async function acknowledgeVisit(visit: PendingVisit, syncedAt: number) {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE visits SET sync_status = 'SYNCED', synced_at = ?, last_error = NULL,
       next_retry_at = NULL WHERE id = ? AND sync_status = 'PENDING' AND synced_at IS NULL`, syncedAt, visit.id,
  );
}

export async function recordFailure(visit: PendingVisit, error: string, nextRetryAt: number | null) {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE visits SET sync_status = ?, retry_count = retry_count + 1,
       last_error = ?, next_retry_at = ? WHERE id = ? AND sync_status = 'PENDING' AND synced_at IS NULL`,
    nextRetryAt === null ? 'FAILED' : 'PENDING', error, nextRetryAt, visit.id,
  );
}

export async function installationId() {
  const db = await getDatabase();
  await db.runAsync('INSERT OR IGNORE INTO installation VALUES (1, ?)', randomUUID());
  const row = await db.getFirstAsync<{ id: string }>('SELECT id FROM installation');
  if (!row) throw new Error('Missing installation ID');
  return row.id;
}

export type RemoteVisit = Omit<Visit, 'syncStatus' | 'syncedAt'> & {
  syncedAt: number;
};

export async function mergeRemoteVisits(visits: RemoteVisit[]) {
  if (!visits.length) return false;
  const db = await getDatabase();
  let changed = false;
  // An existing UUID always wins, including a local upload still awaiting acknowledgement.
  await db.withExclusiveTransactionAsync(async transaction => {
    for (const visit of visits) {
      const result = await transaction.runAsync(
        `INSERT INTO visits (id, shop_name, outcome, note, latitude, longitude, visited_at,
             created_at, sync_status, synced_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'SYNCED', ?)
         ON CONFLICT(id) DO NOTHING`,
        visit.id, visit.shopName, visit.outcome, visit.note, visit.latitude, visit.longitude,
        visit.visitedAt, visit.createdAt, visit.syncedAt,
      );
      if (result.changes) changed = true;
    }
  });
  return changed;
}
