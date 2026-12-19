import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';
import { syncVisits } from './syncVisits';
import { useVisitSync } from './useVisitSync';

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: {
    addEventListener: jest.fn(() => jest.fn()),
    refresh: jest.fn(() => Promise.resolve()),
  },
}));
jest.mock('./background', () => ({ registerBackgroundSync: jest.fn(() => Promise.resolve()) }));
jest.mock('../database/visitRepository', () => ({ listVisitsForDay: jest.fn(() => Promise.resolve([])) }));
jest.mock('./syncVisits', () => ({
  online: jest.fn(() => true),
  syncVisits: jest.fn(),
}));

const sync = jest.mocked(syncVisits);

type Result = Awaited<ReturnType<typeof syncVisits>>;
function result(overrides: Partial<Result> & { pending?: number; failed?: number; next?: number | null }): Result {
  const { pending = 0, failed = 0, next = null, ...rest } = overrides;
  return { connected: true, changed: false, pullFailed: false, queue: { pending, failed, next }, ...rest };
}

function Harness() {
  const { run, busy, message } = useVisitSync();
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => { void run('immediate'); }}>
        <Text>{busy ? 'Syncing…' : 'Sync now'}</Text>
      </Pressable>
      <Text testID="message">{message}</Text>
    </>
  );
}

async function settle() {
  await act(async () => {});
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
  await settle();
}

beforeEach(() => {
  jest.useFakeTimers();
  sync.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

it('shows a pending visit and retries it automatically at the scheduled time', async () => {
  sync
    .mockResolvedValueOnce(result({ pending: 1, next: Date.now() + 5000 }))
    .mockResolvedValueOnce(result({ changed: true }));
  await render(<Harness />);

  await fireEvent.press(screen.getByText('Sync now'));
  await settle();
  expect(screen.getByTestId('message')).toHaveTextContent('1 pending');
  expect(sync).toHaveBeenCalledTimes(1);

  await advance(4999);
  expect(sync).toHaveBeenCalledTimes(1);

  await advance(1);
  expect(sync).toHaveBeenCalledTimes(2);
  expect(sync).toHaveBeenLastCalledWith('due');
  expect(screen.getByTestId('message')).toHaveTextContent('All visits synced');
});

it('shows Syncing while a sync is running', async () => {
  let finish: (value: Result) => void = () => {};
  sync.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  await render(<Harness />);

  await fireEvent.press(screen.getByText('Sync now'));
  expect(screen.getByText('Syncing…')).toBeVisible();

  await act(async () => finish(result({})));
  expect(screen.getByText('Sync now')).toBeVisible();
});

it('shows a retry message and tries again after 30 seconds when sync throws', async () => {
  sync
    .mockRejectedValueOnce(new Error('database locked'))
    .mockResolvedValueOnce(result({}));
  await render(<Harness />);

  await fireEvent.press(screen.getByText('Sync now'));
  await settle();
  expect(screen.getByTestId('message')).toHaveTextContent('Sync unavailable. Retrying shortly.');

  await advance(29999);
  expect(sync).toHaveBeenCalledTimes(1);
  await advance(1);
  expect(sync).toHaveBeenCalledTimes(2);
});

it('does not schedule retries while offline', async () => {
  sync.mockResolvedValueOnce(result({ connected: false, pending: 2, next: Date.now() + 5000 }));
  await render(<Harness />);

  await fireEvent.press(screen.getByText('Sync now'));
  await settle();
  expect(screen.getByTestId('message')).toHaveTextContent('Offline · 2 pending');

  await advance(60000);
  expect(sync).toHaveBeenCalledTimes(1);
});

it('reports visits rejected permanently without scheduling a retry for them', async () => {
  sync.mockResolvedValueOnce(result({ failed: 1 }));
  await render(<Harness />);

  await fireEvent.press(screen.getByText('Sync now'));
  await settle();
  expect(screen.getByTestId('message')).toHaveTextContent('1 needs attention');

  await advance(300000);
  expect(sync).toHaveBeenCalledTimes(1);
});

it('reports a failed download', async () => {
  sync.mockResolvedValueOnce(result({ pullFailed: true }));
  await render(<Harness />);

  await fireEvent.press(screen.getByText('Sync now'));
  await settle();
  expect(screen.getByTestId('message')).toHaveTextContent('Refresh failed');
});
