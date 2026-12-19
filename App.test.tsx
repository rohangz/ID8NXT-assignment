import { fireEvent, render, screen } from '@testing-library/react-native';
import App from './App';

jest.mock('react-native-safe-area-context', () =>
  jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

it('starts with an empty day and returns there without saving a preview', async () => {
  await render(<App />);
  expect(screen.getByRole('header', { name: 'Today’s visits' })).toBeVisible();
  expect(screen.getByText('No visits yet')).toBeVisible();

  await fireEvent.press(screen.getByRole('button', { name: 'Log a visit' }));
  expect(screen.getByRole('header', { name: 'Log a visit' })).toBeVisible();
  await fireEvent.changeText(screen.getByLabelText('Shop name'), 'Market');
  await fireEvent.changeText(screen.getByLabelText('Note (optional)'), 'Call tomorrow');
  await fireEvent.press(screen.getByRole('radio', { name: 'No order' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Follow up' }));
  expect(screen.getByRole('radio', { name: 'Follow up' })).toBeChecked();
  expect(screen.getByRole('radio', { name: 'No order' })).not.toBeChecked();
  expect(screen.getByRole('button', { name: 'Save visit' })).toBeDisabled();

  await fireEvent.press(screen.getByRole('button', { name: 'Back to today’s visits' }));
  expect(screen.getByText('No visits yet')).toBeVisible();
  expect(screen.queryByText('Market')).toBeNull();
});
