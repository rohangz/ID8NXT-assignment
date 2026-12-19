import { createServer, type IncomingMessage } from 'node:http';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { outcomes } from '../src/features/visits/visit.ts';

const directory = process.env.VISITS_DATA_DIR || join(homedir(), '.field-visits');
mkdirSync(directory, { recursive: true });
const db = new DatabaseSync(join(directory, 'server.sqlite'));
db.exec(`
  CREATE TABLE IF NOT EXISTS shops (shop_key TEXT PRIMARY KEY, device_id TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS visits (
    id TEXT PRIMARY KEY, shop_key TEXT NOT NULL REFERENCES shops(shop_key),
    payload TEXT NOT NULL, synced_at INTEGER NOT NULL
  );
`);

const claim = db.prepare('INSERT OR IGNORE INTO shops VALUES (?, ?)');
const owner = db.prepare('SELECT device_id FROM shops WHERE shop_key = ?');
const list = db.prepare(`SELECT payload, synced_at FROM visits JOIN shops USING (shop_key)
  WHERE device_id = ? ORDER BY synced_at DESC`);
const existing = db.prepare('SELECT payload, synced_at FROM visits WHERE id = ?');
const upsert = db.prepare(`INSERT INTO visits VALUES (?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET payload = excluded.payload,
    shop_key = excluded.shop_key, synced_at = excluded.synced_at`);
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function parseVisit(id: string, body: string) {
  const data = JSON.parse(body);
  if (!data || typeof data !== 'object') return;
  const { deviceId, shopName, outcome, note, latitude, longitude, createdAt, visitedAt, updatedAt } = data;
  if (id !== data.id || !uuid.test(id) || typeof deviceId !== 'string' || !uuid.test(deviceId)
    || typeof shopName !== 'string' || !shopName.trim()
    || typeof outcome !== 'string' || !Object.hasOwn(outcomes, outcome)
    || (note !== null && typeof note !== 'string') || (outcome === 'OTHER' && !note?.trim())
    || !Number.isSafeInteger(updatedAt) || updatedAt < createdAt
    || !Number.isSafeInteger(createdAt) || !Number.isSafeInteger(visitedAt)) return;
  const noLocation = latitude === null && longitude === null;
  if (!noLocation && !(Number.isFinite(latitude) && Math.abs(latitude) <= 90
    && Number.isFinite(longitude) && Math.abs(longitude) <= 180)) return;
  return {
    deviceId, updatedAt, key: shopName.trim().toLowerCase(),
    payload: JSON.stringify({ id, deviceId, shopName, outcome, note, latitude, longitude, createdAt, visitedAt, updatedAt }),
  };
}

function save(id: string, visit: NonNullable<ReturnType<typeof parseVisit>>) {
  const { deviceId, key, payload, updatedAt } = visit;
  // Synchronous transaction keeps first ownership and the first visit atomic.
  db.exec('BEGIN IMMEDIATE');
  try {
    const previous = existing.get(id);
    if (previous) {
      const stored = JSON.parse(String(previous.payload));
      const version = stored.updatedAt ?? stored.createdAt;
      if (stored.deviceId !== deviceId || version > updatedAt) {
        db.exec('ROLLBACK');
        return { status: 409, body: { error: 'STALE_OR_FOREIGN_VISIT' } };
      }
      if (version === updatedAt) {
        db.exec('ROLLBACK');
        return JSON.stringify({ ...stored, updatedAt: version }) === payload
          ? { status: 200, body: { id, updatedAt, syncedAt: previous.synced_at } }
          : { status: 409, body: { error: 'ID_CONFLICT' } };
      }
    }
    claim.run(key, deviceId);
    if (owner.get(key)?.device_id !== deviceId) {
      db.exec('ROLLBACK');
      return { status: 409, body: { error: 'SHOP_CLAIMED' } };
    }
    const syncedAt = Date.now();
    upsert.run(id, key, payload, syncedAt);
    db.exec('COMMIT');
    return { status: previous ? 200 : 201, body: { id, updatedAt, syncedAt } };
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

async function readBody(req: IncomingMessage) {
  let body = '';
  req.setEncoding('utf8');
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 1000000) throw new Error('Request too large');
  }
  return body;
}

createServer(async (req, res) => {
  const reply = (status: number, body: object) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  if (req.method === 'GET' && req.url === '/api/v1/visits') {
    const deviceId = req.headers['x-device-id'];
    if (typeof deviceId !== 'string' || !uuid.test(deviceId)) return reply(400, { error: 'INVALID_DEVICE' });
    try {
      const visits = list.all(deviceId).map(row => {
        const visit = JSON.parse(String(row.payload));
        return { ...visit, updatedAt: visit.updatedAt ?? visit.createdAt, syncedAt: row.synced_at };
      });
      return reply(200, { visits });
    } catch {
      return reply(503, { error: 'STORAGE_UNAVAILABLE' });
    }
  }
  const match = req.url?.match(/^\/api\/v1\/visits\/([\w-]+)$/);
  if (req.method !== 'PUT' || !match) return reply(404, { error: 'NOT_FOUND' });
  const id = match[1];
  let visit;
  try {
    visit = parseVisit(id, await readBody(req));
  } catch {
    return reply(400, { error: 'INVALID_BODY' });
  }
  if (!visit) return reply(422, { error: 'INVALID_VISIT' });
  try {
    const { status, body } = save(id, visit);
    reply(status, body);
  } catch {
    reply(503, { error: 'STORAGE_UNAVAILABLE' });
  }
}).listen(Number(process.env.PORT || 3030), '127.0.0.1', () => {
  console.log('Visit API listening on localhost port', process.env.PORT || 3030);
});
