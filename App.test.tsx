import { render, screen } from '@testing-library/react-native';
import App from './App';

it('shows the Field Visits heading at launch', async () => {
  await render(<App />);
  expect(screen.getByRole('header', { name: 'Field Visits' })).toBeVisible();
});
