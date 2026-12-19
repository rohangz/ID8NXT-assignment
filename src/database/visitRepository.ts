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

export async function listVisitsForDay(timestamp: number): Promise<Visit[]> {
  const start = new Date(timestamp);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);

  const db = await getDatabase();
  return db.getAllAsync<Visit>(
    `SELECT id, shop_name AS shopName, outcome, note, latitude, longitude,
            visited_at AS visitedAt, created_at AS createdAt, sync_status AS syncStatus
       FROM visits
      WHERE visited_at >= ? AND visited_at < ?
      ORDER BY visited_at DESC, rowid DESC`,
    start.getTime(), end.getTime(),
  );
}
