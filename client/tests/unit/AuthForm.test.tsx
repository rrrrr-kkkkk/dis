import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it } from 'vitest';
import { store } from '../../src/app/store';
import { AuthForm } from '../../src/components/organisms/AuthForm/AuthForm';

afterEach(cleanup);

it('shows only a compact password meter while entering a registration password', async () => {
  const user = userEvent.setup();
  render(<Provider store={store}><MemoryRouter><AuthForm mode="register"/></MemoryRouter></Provider>);
  const password = screen.getByLabelText('Password', { exact: true });
  expect(screen.queryByRole('meter')).toBeNull();
  await user.click(password);
  expect(screen.queryByRole('meter')).toBeNull();
  await user.type(password, 'weak');
  expect(screen.getByRole('meter').getAttribute('aria-valuetext')).toBe('Weak');
  expect(await screen.findByText('At least 12 characters.')).toBeTruthy();
  expect(screen.queryByText('At least one number.')).toBeNull();
  await user.tab();
  expect(screen.queryByRole('meter')).toBeNull();
  expect(screen.getByText('At least 12 characters.')).toBeTruthy();
  await user.click(password);
  await user.clear(password);
  await user.type(password, 'StrongPassword123!');
  expect(screen.getByRole('meter').getAttribute('aria-valuetext')).toBe('Strong');
  await waitFor(() => expect(screen.queryByText('At least 12 characters.')).toBeNull());
  await user.click(screen.getByLabelText('Confirm password'));
  expect(screen.queryByRole('meter')).toBeNull();
});
