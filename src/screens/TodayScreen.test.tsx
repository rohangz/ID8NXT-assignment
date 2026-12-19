import { fireEvent, render, screen } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { listVisitsForDay } from '../database/visitRepository';
import type { Visit } from '../features/visits/visit';
import { createAppStore } from '../store/store';
import { TodayScreen } from './TodayScreen';

jest.mock('../database/visitRepository', () => ({ listVisitsForDay: jest.fn() }));

function visit(id: string, shopName: string, syncStatus: Visit['syncStatus']): Visit {
  return {
    id, shopName, outcome: 'COMPLETED', note: null, latitude: null, longitude: null,
    visitedAt: Date.now(), createdAt: Date.now(),
    syncedAt: syncStatus === 'SYNCED' ? Date.now() : null, syncStatus,
  };
}

const permission = { access: 'granted' as const, check: jest.fn(() => Promise.resolve(true)) };

async function renderToday(sync: Partial<Parameters<typeof TodayScreen>[0]['sync']> = {}) {
  const props = { run: jest.fn(() => Promise.resolve()), busy: false, message: '', ...sync };
  await render(
    <Provider store={createAppStore()}>
      <TodayScreen onLog={jest.fn()} permission={permission} sync={props} />
    </Provider>,
  );
  await screen.findByText('Retry Mart');
  return props;
}

beforeEach(() => {
  jest.mocked(listVisitsForDay).mockResolvedValue([
    visit('a', 'Retry Mart', 'PENDING'),
    visit('b', 'Rejected Stores', 'FAILED'),
    visit('c', 'Done Traders', 'SYNCED'),
  ]);
});

it('labels each visit with its retry state', async () => {
  await renderToday();

  expect(screen.getByText('Pending sync')).toBeVisible();
  expect(screen.getByText('Needs attention')).toBeVisible();
  expect(screen.getByText('Synced')).toBeVisible();
});

it('shows the queue summary from the last sync', async () => {
  await renderToday({ message: '1 pending · 1 needs attention' });

  expect(screen.getByText('1 pending · 1 needs attention')).toBeVisible();
});

it('retries pending visits immediately when Sync now is pressed', async () => {
  const sync = await renderToday();

  await fireEvent.press(screen.getByRole('button', { name: 'Sync now' }));

  expect(sync.run).toHaveBeenCalledWith('immediate');
});

it('disables Sync now while a retry is running', async () => {
  const sync = await renderToday({ busy: true });

  const button = screen.getByRole('button', { name: 'Syncing…' });
  expect(button).toBeDisabled();
  await fireEvent.press(button);
  expect(sync.run).not.toHaveBeenCalled();
});
