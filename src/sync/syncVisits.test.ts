import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import {
  acknowledgeVisit, installationId, mergeRemoteVisits, pendingVisits, queueSummary, recordFailure,
  type PendingVisit,
} from '../database/visitRepository';
import { syncVisits } from './syncVisits';

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: jest.fn() },
}));
jest.mock('../database/visitRepository', () => ({
  acknowledgeVisit: jest.fn(),
  installationId: jest.fn(),
  mergeRemoteVisits: jest.fn(),
  pendingVisits: jest.fn(),
  queueSummary: jest.fn(),
  recordFailure: jest.fn(),
}));

const now = 1_000_000;
const deviceId = '22222222-2222-4222-8222-222222222222';
const fetchMock = jest.fn();
const netFetch = jest.mocked(NetInfo.fetch);
const onlineState = { isConnected: true, isInternetReachable: true } as NetInfoState;
const offlineState = { isConnected: false, isInternetReachable: false } as NetInfoState;

function pending(retryCount = 0): PendingVisit {
  return {
    id: '11111111-1111-4111-8111-111111111111', shopName: 'Corner Shop', outcome: 'COMPLETED',
    note: null, latitude: null, longitude: null, visitedAt: now, createdAt: now,
    syncedAt: null, syncStatus: 'PENDING', retryCount,
  };
}

function response(status: number, body: unknown = {}, headers: Record<string, string> = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    headers: { get: (name: string) => headers[name] ?? null },
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = fetchMock;
  jest.spyOn(Date, 'now').mockReturnValue(now);
  jest.spyOn(Math, 'random').mockReturnValue(1);
  netFetch.mockResolvedValue(onlineState);
  jest.mocked(installationId).mockResolvedValue(deviceId);
  jest.mocked(queueSummary).mockResolvedValue({ pending: 1, failed: 0, next: null });
  jest.mocked(mergeRemoteVisits).mockResolvedValue(false);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('upload retries', () => {
  it('schedules a transient server error five seconds out on the first attempt', async () => {
    const visit = pending();
    jest.mocked(pendingVisits).mockResolvedValue([visit]);
    fetchMock.mockResolvedValue(response(503));

    await syncVisits('due');

    expect(recordFailure).toHaveBeenCalledWith(visit, 'HTTP_503', now + 5000);
    expect(acknowledgeVisit).not.toHaveBeenCalled();
  });

  it('applies up to 20% jitter below the backoff delay', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    jest.mocked(pendingVisits).mockResolvedValue([pending()]);
    fetchMock.mockResolvedValue(response(503));

    await syncVisits('due');

    expect(recordFailure).toHaveBeenCalledWith(expect.anything(), 'HTTP_503', now + 4000);
  });

  it.each([
    [1, 10000],
    [3, 40000],
    [6, 300000],
    [12, 300000],
  ])('doubles the delay per attempt and caps it at five minutes (attempt %i)', async (attempt, delay) => {
    jest.mocked(pendingVisits).mockResolvedValue([pending(attempt)]);
    fetchMock.mockResolvedValue(response(500));

    await syncVisits('due');

    expect(recordFailure).toHaveBeenCalledWith(expect.anything(), 'HTTP_500', now + delay);
  });

  it('waits for a longer Retry-After header from the server', async () => {
    jest.mocked(pendingVisits).mockResolvedValue([pending()]);
    fetchMock.mockResolvedValue(response(429, {}, { 'Retry-After': '60' }));

    await syncVisits('due');

    expect(recordFailure).toHaveBeenCalledWith(expect.anything(), 'HTTP_429', now + 60000);
  });

  it('keeps its own backoff when Retry-After is shorter', async () => {
    jest.mocked(pendingVisits).mockResolvedValue([pending(2)]);
    fetchMock.mockResolvedValue(response(503, {}, { 'Retry-After': '1' }));

    await syncVisits('due');

    expect(recordFailure).toHaveBeenCalledWith(expect.anything(), 'HTTP_503', now + 20000);
  });

  it('retries a network failure', async () => {
    jest.mocked(pendingVisits).mockResolvedValue([pending()]);
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await syncVisits('due');

    expect(recordFailure).toHaveBeenCalledWith(expect.anything(), 'NETWORK', now + 5000);
  });

  it('retries an acknowledgement that does not match the visit', async () => {
    jest.mocked(pendingVisits).mockResolvedValue([pending()]);
    fetchMock.mockResolvedValue(response(200, { id: 'other', syncedAt: now }));

    await syncVisits('due');

    expect(recordFailure).toHaveBeenCalledWith(expect.anything(), 'INVALID_ACK', now + 5000);
  });

  it.each([400, 409, 413, 422])('stops retrying after a permanent HTTP %i rejection', async status => {
    jest.mocked(pendingVisits).mockResolvedValue([pending()]);
    fetchMock.mockResolvedValue(response(status));

    await syncVisits('due');

    expect(recordFailure).toHaveBeenCalledWith(expect.anything(), `HTTP_${status}`, null);
  });

  it('acknowledges a visit once the server confirms it', async () => {
    const visit = pending(4);
    jest.mocked(pendingVisits).mockResolvedValue([visit]);
    fetchMock.mockResolvedValue(response(201, { id: visit.id, syncedAt: now + 1 }));

    const result = await syncVisits('due');

    expect(acknowledgeVisit).toHaveBeenCalledWith(visit, now + 1);
    expect(recordFailure).not.toHaveBeenCalled();
    expect(result.changed).toBe(true);
  });

  it('does not use up an attempt when the connection drops during the upload', async () => {
    jest.mocked(pendingVisits).mockResolvedValue([pending()]);
    netFetch
      .mockResolvedValueOnce(onlineState)
      .mockResolvedValueOnce(onlineState)
      .mockResolvedValue(offlineState);
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    const result = await syncVisits('due');

    expect(recordFailure).not.toHaveBeenCalled();
    expect(result.connected).toBe(false);
  });

  it('does not attempt uploads while offline', async () => {
    netFetch.mockResolvedValue(offlineState);

    const result = await syncVisits('immediate');

    expect(pendingVisits).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.connected).toBe(false);
  });
});

describe('sync modes', () => {
  it('waits for each retry deadline on routine runs and skips the download', async () => {
    jest.mocked(pendingVisits).mockResolvedValue([]);

    await syncVisits('due');

    expect(pendingVisits).toHaveBeenCalledWith(now, false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('retries every pending visit immediately on Sync now, then downloads', async () => {
    const visit = pending(3);
    jest.mocked(pendingVisits).mockResolvedValue([visit]);
    fetchMock
      .mockResolvedValueOnce(response(201, { id: visit.id, syncedAt: now }))
      .mockResolvedValueOnce(response(200, { visits: [] }));

    const result = await syncVisits('immediate');

    expect(pendingVisits).toHaveBeenCalledWith(now, true);
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/v1\/visits$/), expect.anything(),
    );
    expect(mergeRemoteVisits).toHaveBeenCalledWith([]);
    expect(result.pullFailed).toBe(false);
  });

  it('reports a failed download without losing the upload result', async () => {
    jest.mocked(pendingVisits).mockResolvedValue([]);
    fetchMock.mockResolvedValue(response(503));

    const result = await syncVisits('refresh');

    expect(result).toMatchObject({ connected: true, pullFailed: true });
  });
});
