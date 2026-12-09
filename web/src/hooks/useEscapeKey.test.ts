import { renderHook, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useEscapeKey } from './useEscapeKey';
import { useUIStore } from '../store/useUIStore';

describe('useEscapeKey', () => {
  beforeEach(() => {
    useUIStore.setState({ confirmDialog: null });
  });

  it('calls onEscape for Escape only', () => {
    const onEscape = vi.fn();
    renderHook(() => useEscapeKey(true, onEscape));

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onEscape).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it('does nothing while inactive', () => {
    const onEscape = vi.fn();
    renderHook(() => useEscapeKey(false, onEscape));

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onEscape).not.toHaveBeenCalled();
  });

  it('defers to an open confirm dialog', () => {
    const onEscape = vi.fn();
    useUIStore.setState({ confirmDialog: { message: 'Sure?', onConfirm: vi.fn() } });
    renderHook(() => useEscapeKey(true, onEscape));

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onEscape).not.toHaveBeenCalled();
  });
});
