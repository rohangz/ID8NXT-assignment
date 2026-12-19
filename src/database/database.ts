import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

async function openDatabase() {
  const db = await openDatabaseAsync('field-visits.db');
  try {
    const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    if (version?.user_version === 0) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          CREATE TABLE visits (
            id TEXT PRIMARY KEY NOT NULL,
            shop_name TEXT NOT NULL CHECK (length(trim(shop_name)) > 0),
            outcome TEXT NOT NULL CHECK (outcome IN (
              'COMPLETED','FOLLOW_UP','NOT_INTERESTED','SHOP_CLOSED','UNAVAILABLE','OTHER'
            )),
            note TEXT,
            latitude REAL CHECK (latitude BETWEEN -90 AND 90),
            longitude REAL CHECK (longitude BETWEEN -180 AND 180),
            visited_at INTEGER NOT NULL,
            created_at INTEGER NOT NULL,
            sync_status TEXT NOT NULL DEFAULT 'PENDING'
              CHECK (sync_status IN ('PENDING','SYNCED','FAILED')),
            retry_count INTEGER NOT NULL DEFAULT 0,
            next_retry_at INTEGER,
            last_error TEXT,
            synced_at INTEGER,
            CHECK ((latitude IS NULL) = (longitude IS NULL)),
            CHECK (outcome <> 'OTHER' OR length(trim(coalesce(note, ''))) > 0)
          );
          CREATE INDEX visits_date ON visits(visited_at);
          CREATE INDEX visits_sync ON visits(sync_status, next_retry_at);
          PRAGMA user_version = 1;
        `);
      });
    }
    if (version && version.user_version < 2) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          CREATE TABLE installation (singleton INTEGER PRIMARY KEY CHECK (singleton = 1), id TEXT NOT NULL);
          PRAGMA user_version = 2;
        `);
      });
    }
    if (version && version.user_version < 3) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          ALTER TABLE visits ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0;
          UPDATE visits SET updated_at = created_at;
          PRAGMA user_version = 3;
        `);
      });
    }
    if (version && version.user_version < 4) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          DROP TRIGGER IF EXISTS visit_edited;
          -- Only business edits create a new upload. Acknowledgements never queue themselves.
          CREATE TRIGGER visit_edited AFTER UPDATE OF shop_name, outcome, note, latitude, longitude, visited_at
          ON visits WHEN NEW.updated_at = OLD.updated_at BEGIN
            UPDATE visits SET updated_at = max(OLD.updated_at + 1, CAST(unixepoch('subsec') * 1000 AS INTEGER)),
              sync_status = 'PENDING', synced_at = NULL, retry_count = 0,
              next_retry_at = NULL, last_error = NULL WHERE id = NEW.id;
          END;
          PRAGMA user_version = 4;
        `);
      });
    }
    return db;
  } catch (error) {
    await db.closeAsync();
    throw error;
  }
}

// Share initialization across concurrent reads and writes. Allow retry after a failed open.
let opening: Promise<SQLiteDatabase> | undefined;

export function getDatabase() {
  opening ??= openDatabase().catch(error => {
    opening = undefined;
    throw error;
  });
  return opening;
}
