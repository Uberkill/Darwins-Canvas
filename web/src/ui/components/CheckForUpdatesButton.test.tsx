import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { CheckForUpdatesButton } from './CheckForUpdatesButton';

describe('CheckForUpdatesButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders idle state', () => {
    render(<CheckForUpdatesButton />);
    expect(screen.getByText('Check for Updates')).toBeTruthy();
  });

  it('handles lack of serviceWorker', async () => {
    // navigator.serviceWorker is missing in standard jsdom unless mocked
    render(<CheckForUpdatesButton />);
    const btn = screen.getByText('Check for Updates');
    
    await act(async () => {
      fireEvent.click(btn);
    });
    
    expect(screen.getByText('Check Failed')).toBeTruthy();
    
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    
    expect(screen.getByText('Check for Updates')).toBeTruthy();
  });

  it('handles update success', async () => {
    const mockUpdate = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'serviceWorker', {
      value: {
        ready: Promise.resolve({ update: mockUpdate }),
      },
      writable: true,
      configurable: true,
    });

    render(<CheckForUpdatesButton />);
    const btn = screen.getByText('Check for Updates');
    
    await act(async () => {
      fireEvent.click(btn);
    });
    
    // Status should be checking before timeout
    expect(screen.getByText('Checking...')).toBeTruthy();
    
    await act(async () => {
      vi.advanceTimersByTime(800);
    });
    
    expect(screen.getByText('Up to Date')).toBeTruthy();
    expect(mockUpdate).toHaveBeenCalled();
    
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    
    expect(screen.getByText('Check for Updates')).toBeTruthy();
  });

  it('handles update failure', async () => {
    const mockUpdate = vi.fn().mockRejectedValue(new Error('Failed'));
    Object.defineProperty(navigator, 'serviceWorker', {
      value: {
        ready: Promise.resolve({ update: mockUpdate }),
      },
      writable: true,
      configurable: true,
    });

    vi.spyOn(console, 'error').mockImplementation(() => {});

    render(<CheckForUpdatesButton />);
    const btn = screen.getByText('Check for Updates');
    
    await act(async () => {
      fireEvent.click(btn);
    });
    
    expect(screen.getByText('Check Failed')).toBeTruthy();
    expect(console.error).toHaveBeenCalled();
    
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    
    expect(screen.getByText('Check for Updates')).toBeTruthy();
  });

  it('shows Update Ready and notifies UpdatePrompt when a waiting SW exists', async () => {
    const mockUpdate = vi.fn().mockResolvedValue(undefined);
    const onEvent = vi.fn();
    window.addEventListener('DARWINS_UPDATE_AVAILABLE', onEvent);

    Object.defineProperty(navigator, 'serviceWorker', {
      value: {
        ready: Promise.resolve({ waiting: {}, update: mockUpdate }),
      },
      writable: true,
      configurable: true,
    });

    render(<CheckForUpdatesButton />);
    await act(async () => {
      fireEvent.click(screen.getByText('Check for Updates'));
    });

    expect(screen.getByText('Update Ready')).toBeTruthy();
    expect(onEvent).toHaveBeenCalledTimes(1);
    window.removeEventListener('DARWINS_UPDATE_AVAILABLE', onEvent);
  });

  it('notifies when the update check finds a new waiting worker', async () => {
    const registration: any = {
      waiting: null,
      update: vi.fn().mockImplementation(async () => { registration.waiting = {}; }),
    };
    Object.defineProperty(navigator, 'serviceWorker', {
      value: { ready: Promise.resolve(registration) },
      writable: true,
      configurable: true,
    });

    render(<CheckForUpdatesButton />);
    await act(async () => {
      fireEvent.click(screen.getByText('Check for Updates'));
    });

    expect(screen.getByText('Update Ready')).toBeTruthy();
  });

  it('fails when the service worker never becomes ready', async () => {
    Object.defineProperty(navigator, 'serviceWorker', {
      value: { ready: new Promise(() => {}) },
      writable: true,
      configurable: true,
    });

    render(<CheckForUpdatesButton />);
    await act(async () => {
      fireEvent.click(screen.getByText('Check for Updates'));
    });
    expect(screen.getByText('Checking...')).toBeTruthy();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(screen.getByText('Check Failed')).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByText('Check for Updates')).toBeTruthy();
  });

  it('returns to idle after the update-ready notice', async () => {
    Object.defineProperty(navigator, 'serviceWorker', {
      value: { ready: Promise.resolve({ waiting: {}, update: vi.fn() }) },
      writable: true,
      configurable: true,
    });

    render(<CheckForUpdatesButton />);
    await act(async () => {
      fireEvent.click(screen.getByText('Check for Updates'));
    });
    expect(screen.getByText('Update Ready')).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(screen.getByText('Check for Updates')).toBeTruthy();
  });

  it('stops waiting for an installing worker after the timeout', async () => {
    const installing: any = {
      state: 'installing',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    const registration: any = { waiting: null, installing, update: vi.fn().mockResolvedValue(undefined) };
    Object.defineProperty(navigator, 'serviceWorker', {
      value: { ready: Promise.resolve(registration) },
      writable: true,
      configurable: true,
    });

    render(<CheckForUpdatesButton />);
    await act(async () => {
      fireEvent.click(screen.getByText('Check for Updates'));
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(800);
    });

    expect(screen.getByText('Up to Date')).toBeTruthy();
  });

  it('waits for an installing worker to finish', async () => {
    let stateChange: (() => void) | null = null;
    const installing: any = {
      state: 'installing',
      addEventListener: vi.fn((_: string, cb: () => void) => { stateChange = cb; }),
      removeEventListener: vi.fn(),
    };
    const registration: any = { waiting: null, installing, update: vi.fn().mockResolvedValue(undefined) };
    Object.defineProperty(navigator, 'serviceWorker', {
      value: { ready: Promise.resolve(registration) },
      writable: true,
      configurable: true,
    });

    render(<CheckForUpdatesButton />);
    await act(async () => {
      fireEvent.click(screen.getByText('Check for Updates'));
    });

    installing.state = 'installed';
    await act(async () => { stateChange!(); });

    expect(screen.getByText('Update Ready')).toBeTruthy();
    expect(installing.removeEventListener).toHaveBeenCalled();
  });
});
