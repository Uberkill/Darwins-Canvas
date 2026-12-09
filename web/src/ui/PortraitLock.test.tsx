import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { PortraitLock } from './PortraitLock';

describe('PortraitLock Component', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1024 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 768 });
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders nothing when in landscape mode', () => {
    render(<PortraitLock />);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('renders portrait lock overlay when in portrait mode', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 375 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 812 });
    render(<PortraitLock />);
    expect(screen.getByText('Please Rotate Your Device')).toBeInTheDocument();
  });

  it('dynamically responds to window resize events', () => {
    render(<PortraitLock />);
    expect(screen.queryByRole('alertdialog')).toBeNull();

    act(() => {
      Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 375 });
      Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 812 });
      window.dispatchEvent(new Event('resize'));
    });

    expect(screen.getByText('Please Rotate Your Device')).toBeInTheDocument();

    act(() => {
      Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 812 });
      Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 375 });
      window.dispatchEvent(new Event('resize'));
    });

    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('hides the lock screen if keyboard opens in portrait mode', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 375 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 812 });
    
    render(<PortraitLock />);
    expect(screen.getByText('Please Rotate Your Device')).toBeInTheDocument();

    act(() => {
      const input = document.createElement('input');
      document.body.appendChild(input);
      input.focus();
      window.dispatchEvent(new Event('resize'));
    });

    expect(screen.queryByText('Please Rotate Your Device')).toBeNull();

    act(() => {
      (document.activeElement as HTMLElement)?.blur();
      window.dispatchEvent(new Event('focusout'));
      vi.advanceTimersByTime(150);
    });

    expect(screen.getByText('Please Rotate Your Device')).toBeInTheDocument();
  });

  it('lets tablets dismiss the portrait warning', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 768 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 1024 });

    render(<PortraitLock />);
    expect(screen.getByText('Landscape Recommended')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Play Anyway'));
    expect(screen.queryByText('Landscape Recommended')).toBeNull();
  });

  it('does not offer a dismiss button on phones', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 375 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 812 });

    render(<PortraitLock />);
    expect(screen.getByText('Please Rotate Your Device')).toBeInTheDocument();
    expect(screen.queryByText('Play Anyway')).toBeNull();
  });

  it('makes the app behind it inert and keeps focus in the notice', () => {
    const app = document.createElement('div');
    app.className = 'app-container';
    document.body.appendChild(app);
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 375 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 812 });

    const { unmount } = render(<PortraitLock />);

    expect(app.inert).toBe(true);
    // Keyboard focus must not be able to reach the invisible game behind it.
    expect(document.activeElement).toBe(screen.getByRole('alertdialog'));

    unmount();
    expect(app.inert).toBe(false);
    app.remove();
  });
});

