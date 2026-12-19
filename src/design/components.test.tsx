import { render, screen } from '@testing-library/react-native';
import { SyncBadge } from './components';

it('labels sync status without relying on color', async () => {
  const badge = await render(<SyncBadge synced={false} />);
  expect(screen.getByText('Pending sync')).toBeVisible();
  await badge.rerender(<SyncBadge synced />);
  expect(screen.getByText('Synced')).toBeVisible();
});
