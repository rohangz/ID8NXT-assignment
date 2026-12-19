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
// All installations share the demo account. Shop ownership applies only to writes.
const list = db.prepare('SELECT payload, synced_at FROM visits ORDER BY synced_at DESC');
const existing = db.prepare('SELECT payload, synced_at FROM visits WHERE id = ?');
const insert = db.prepare('INSERT INTO visits (id, shop_key, payload, synced_at) VALUES (?, ?, ?, ?)');
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function parseVisit(id: string, body: string) {
  const data = JSON.parse(body);
  if (!data || typeof data !== 'object') return;
  const { deviceId, shopName, outcome, note, latitude, longitude, createdAt, visitedAt } = data;
  if (id !== data.id || !uuid.test(id) || typeof deviceId !== 'string' || !uuid.test(deviceId)
    || typeof shopName !== 'string' || !shopName.trim()
    || typeof outcome !== 'string' || !Object.hasOwn(outcomes, outcome)
    || (note !== null && typeof note !== 'string') || (outcome === 'OTHER' && !note?.trim())
    || !Number.isSafeInteger(createdAt) || !Number.isSafeInteger(visitedAt)) return;
  const noLocation = latitude === null && longitude === null;
  if (!noLocation && !(Number.isFinite(latitude) && Math.abs(latitude) <= 90
    && Number.isFinite(longitude) && Math.abs(longitude) <= 180)) return;
  return {
    deviceId, key: shopName.trim().toLowerCase(),
    payload: JSON.stringify({ id, deviceId, shopName, outcome, note, latitude, longitude, createdAt, visitedAt }),
  };
}

function save(id: string, visit: NonNullable<ReturnType<typeof parseVisit>>) {
  const { deviceId, key, payload } = visit;
  // Synchronous transaction keeps first ownership and the first visit atomic.
  db.exec('BEGIN IMMEDIATE');
  try {
    const previous = existing.get(id);
    if (previous) {
      db.exec('ROLLBACK');
      // Older demo rows may contain an update timestamp. Compare only immutable fields.
      const stored = parseVisit(id, String(previous.payload));
      return stored?.payload === payload
        ? { status: 200, body: { id, syncedAt: previous.synced_at } }
        : { status: 409, body: { error: 'ID_CONFLICT' } };
    }
    claim.run(key, deviceId);
    if (owner.get(key)?.device_id !== deviceId) {
      db.exec('ROLLBACK');
      return { status: 409, body: { error: 'SHOP_CLAIMED' } };
    }
    const syncedAt = Date.now();
    insert.run(id, key, payload, syncedAt);
    db.exec('COMMIT');
    return { status: 201, body: { id, syncedAt } };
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

export const server = createServer(async (req, res) => {
  const reply = (status: number, body: object) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  if (req.method === 'GET' && req.url === '/health') {
    try {
      db.prepare('SELECT id FROM visits LIMIT 1').get();
      return reply(200, { status: 'ready' });
    } catch {
      return reply(503, { status: 'unavailable' });
    }
  }
  if (req.method === 'GET' && req.url === '/api/v1/visits') {
    try {
      const visits = list.all().map(row => {
        const { id, shopName, outcome, note, latitude, longitude, visitedAt, createdAt } =
          JSON.parse(String(row.payload));
        return { id, shopName, outcome, note, latitude, longitude, visitedAt, createdAt, syncedAt: row.synced_at };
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

server.once('close', () => db.close());
