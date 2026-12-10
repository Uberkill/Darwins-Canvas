import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EmergencyResetButton } from './EmergencyResetButton';

vi.mock('../../utils/saveSystem', () => ({
  closeSaveDB: vi.fn(),
}));

vi.mock('../../features/collection/collectionDB', () => ({
  closeCollectionDB: vi.fn(),
}));

function makeDeleteRequest() {
  const request: any = {};
  queueMicrotask(() => request.onsuccess?.());
  return request;
}

describe('EmergencyResetButton', () => {
  let locationReloadMock: any;

  beforeEach(() => {
    vi.clearAllMocks();
    locationReloadMock = vi.fn();
    Object.defineProperty(window, 'location', {
      value: { reload: locationReloadMock },
      writable: true,
      configurable: true,
    });
  });

  it('renders initial state', () => {
    render(<EmergencyResetButton />);
    expect(screen.getByText('Reset App')).toBeTruthy();
  });

  it('shows confirmation when clicked', () => {
    render(<EmergencyResetButton />);
    fireEvent.click(screen.getByText('Reset App'));

    expect(screen.getByText('FACTORY RESET APP?')).toBeTruthy();
    expect(screen.getByText('Cancel')).toBeTruthy();
    expect(screen.getByText('Yes, Hard Reset')).toBeTruthy();
  });

  it('cancels confirmation', () => {
    render(<EmergencyResetButton />);
    fireEvent.click(screen.getByText('Reset App'));

    fireEvent.click(screen.getByText('Cancel'));
    expect(screen.queryByText('FACTORY RESET APP?')).toBeNull();
    expect(screen.getByText('Reset App')).toBeTruthy();
  });

  it('deletes only this app\'s data and reloads', async () => {
    const mockDeleteDatabase = vi.fn(() => makeDeleteRequest());
    Object.defineProperty(globalThis, 'indexedDB', {
      value: {
        deleteDatabase: mockDeleteDatabase,
      },
      writable: true,
      configurable: true,
    });

    const localStore: Record<string, string> = {
      'darwins-canvas-settings': '{"uiScale":1}',
      'unrelated-app-key': 'keep me',
    };
    const removeItem = vi.fn((key: string) => { delete localStore[key]; });
    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        get length() { return Object.keys(localStore).length; },
        key: (i: number) => Object.keys(localStore)[i] ?? null,
        removeItem,
      },
      writable: true,
      configurable: true,
    });

    const unregisterApp = vi.fn().mockResolvedValue(true);
    const unregisterOther = vi.fn().mockResolvedValue(true);
    Object.defineProperty(navigator, 'serviceWorker', {
      value: {
        getRegistrations: vi.fn().mockResolvedValue([
          { scope: 'https://example.com/Darwins-Canvas/', unregister: unregisterApp },
          { scope: 'https://example.com/Other-App/', unregister: unregisterOther },
        ]),
      },
      writable: true,
      configurable: true,
    });

    const cacheDelete = vi.fn().mockResolvedValue(true);
    Object.defineProperty(globalThis, 'caches', {
      value: {
        keys: vi.fn().mockResolvedValue([
          'workbox-precache-v2-https://example.com/Darwins-Canvas/',
          'darwins-canvas-audio',
          'other-app-cache',
        ]),
        delete: cacheDelete,
      },
      writable: true,
      configurable: true,
    });

    render(<EmergencyResetButton />);
    fireEvent.click(screen.getByText('Reset App'));

    await act(async () => {
      fireEvent.click(screen.getByText('Yes, Hard Reset'));
    });

    // Only the two app databases, never "every database on the origin".
    expect(mockDeleteDatabase).toHaveBeenCalledTimes(2);
    expect(mockDeleteDatabase).toHaveBeenCalledWith('darwins-canvas-saves');
    expect(mockDeleteDatabase).toHaveBeenCalledWith('DarwinCollectionDB');

    // Only app-owned storage keys.
    expect(removeItem).toHaveBeenCalledWith('darwins-canvas-settings');
    expect(removeItem).not.toHaveBeenCalledWith('unrelated-app-key');
    expect(localStore['unrelated-app-key']).toBe('keep me');

    // Only app-scoped service workers and caches.
    expect(unregisterApp).toHaveBeenCalled();
    expect(unregisterOther).not.toHaveBeenCalled();
    expect(cacheDelete).toHaveBeenCalledWith('workbox-precache-v2-https://example.com/Darwins-Canvas/');
    expect(cacheDelete).toHaveBeenCalledWith('darwins-canvas-audio');
    expect(cacheDelete).not.toHaveBeenCalledWith('other-app-cache');

    expect(locationReloadMock).toHaveBeenCalled();
  });

  it('does not reload and asks to close other tabs when deletion is blocked', async () => {
    const blockedRequest = () => {
      const request: any = {};
      queueMicrotask(() => request.onblocked?.());
      return request;
    };
    Object.defineProperty(globalThis, 'indexedDB', {
      value: { deleteDatabase: vi.fn(blockedRequest) },
      writable: true,
      configurable: true,
    });

    render(<EmergencyResetButton />);
    fireEvent.click(screen.getByText('Reset App'));
    await act(async () => {
      fireEvent.click(screen.getByText('Yes, Hard Reset'));
    });

    // Reloading here would look like a successful reset while the data is still there.
    expect(locationReloadMock).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toMatch(/Another tab is still using/);
  });

  it('still reloads when cache or service worker cleanup fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    Object.defineProperty(globalThis, 'indexedDB', {
      value: { deleteDatabase: vi.fn(() => makeDeleteRequest()) },
      writable: true,
      configurable: true,
    });

    Object.defineProperty(navigator, 'serviceWorker', {
      value: {
        getRegistrations: vi.fn().mockRejectedValue(new Error('SW Error')),
      },
      writable: true,
      configurable: true,
    });

    Object.defineProperty(globalThis, 'caches', {
      value: {
        keys: vi.fn().mockRejectedValue(new Error('Cache Error')),
      },
      writable: true,
      configurable: true,
    });

    render(<EmergencyResetButton />);
    fireEvent.click(screen.getByText('Reset App'));

    await act(async () => {
      fireEvent.click(screen.getByText('Yes, Hard Reset'));
    });

    expect(console.error).toHaveBeenCalled();
    expect(locationReloadMock).toHaveBeenCalled();
  });
});
