import { act, render } from '@testing-library/react-native';
import { BackHandler } from 'react-native';
import RootLayout from '../../app/_layout';
import { moveToBackground } from '../audio/appClosed';

const mockCanGoBack = jest.fn();
jest.mock('expo-router', () => ({
  Stack: () => null,
  router: { canGoBack: () => mockCanGoBack() },
}));
jest.mock('../audio/appClosed', () => ({
  moveToBackground: jest.fn(() => true),
}));
jest.mock('../state/playerStore', () => ({
  usePlayerStore: (pick: (s: object) => unknown) =>
    pick({ ready: true, initialize: async () => undefined }),
}));

it.each([
  ['goes back inside the app', true, false],
  ['leaves the first screen without ending the app', false, true],
])('Back %s', async (_name, canGoBack, handled) => {
  const add = jest.spyOn(BackHandler, 'addEventListener');
  await render(<RootLayout />);
  mockCanGoBack.mockReturnValue(canGoBack);
  const [, onBack] = add.mock.calls[add.mock.calls.length - 1];
  let result: boolean | null | undefined;
  await act(async () => {
    result = onBack({} as Parameters<typeof onBack>[0]);
  });
  expect(result).toBe(handled);
  expect(moveToBackground).toHaveBeenCalledTimes(handled ? 1 : 0);
  add.mockRestore();
  jest.mocked(moveToBackground).mockClear();
});
