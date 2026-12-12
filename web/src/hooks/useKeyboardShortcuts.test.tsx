import { renderHook, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';
import { useUIStore } from '../store/useUIStore';
import { useEngineStore } from '../store/useEngineStore';
import { useCollectionStore } from '../features/collection/useCollectionStore';
import { useRewardsStore } from '../features/rewards/useRewardsStore';

vi.mock('../engine/audioEngine', () => ({
  audio: { playUIClick: vi.fn() },
}));

describe('useKeyboardShortcuts', () => {
  beforeEach(() => {
    useUIStore.setState({
      activeTool: 'POINTER',
      isPanelOpen: false,
      isPauseMenuOpen: false,
      isTutorialOpen: false,
      isOnboardingOpen: false,
      isStatsOpen: false,
      isWorldMapOpen: false,
      confirmDialog: null,
    });
    useEngineStore.setState({ timeScale: 1, previousTimeScale: 1 });
    useCollectionStore.setState({ isOpen: false });
    useRewardsStore.setState({ unlocks: [] });
  });

  it('does nothing when not playing', () => {
    renderHook(() => useKeyboardShortcuts(false));
    fireEvent.keyDown(window, { key: '5', code: 'Digit5' });
    expect(useUIStore.getState().activeTool).toBe('POINTER');
  });

  it('selects god tools with digit keys', () => {
    renderHook(() => useKeyboardShortcuts(true));
    fireEvent.keyDown(window, { key: '5', code: 'Digit5' });
    expect(useUIStore.getState().activeTool).toBe('FEED');
  });

  it('selects a researched tool with its digit once unlocked', () => {
    renderHook(() => useKeyboardShortcuts(true));

    fireEvent.keyDown(window, { key: '9', code: 'Digit9' });
    expect(useUIStore.getState().activeTool).toBe('POINTER');

    useRewardsStore.setState({ unlocks: ['research:bloom-tool'] });
    fireEvent.keyDown(window, { key: '9', code: 'Digit9' });
    expect(useUIStore.getState().activeTool).toBe('BLOOM');
  });

  it('toggles pause with Space and resumes the previous speed', () => {
    useEngineStore.setState({ timeScale: 10, previousTimeScale: 10 });
    renderHook(() => useKeyboardShortcuts(true));

    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(useEngineStore.getState().timeScale).toBe(0);
    expect(useEngineStore.getState().previousTimeScale).toBe(10);

    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(useEngineStore.getState().timeScale).toBe(10);
  });

  it('opens the Field Guide with H', () => {
    renderHook(() => useKeyboardShortcuts(true));
    fireEvent.keyDown(window, { key: 'h' });
    expect(useUIStore.getState().isTutorialOpen).toBe(true);
  });

  it('opens the World Map with M', () => {
    renderHook(() => useKeyboardShortcuts(true));

    fireEvent.keyDown(window, { key: 'm' });

    expect(useUIStore.getState().isWorldMapOpen).toBe(true);
  });

  it('ignores shortcuts while typing', () => {
    renderHook(() => useKeyboardShortcuts(true));
    const input = document.createElement('input');
    document.body.appendChild(input);

    fireEvent.keyDown(input, { key: '5', code: 'Digit5' });
    expect(useUIStore.getState().activeTool).toBe('POINTER');

    input.remove();
  });

  it('ignores shortcuts while a modal is open', () => {
    renderHook(() => useKeyboardShortcuts(true));
    useUIStore.setState({ isPauseMenuOpen: true });

    fireEvent.keyDown(window, { key: '3', code: 'Digit3' });
    expect(useUIStore.getState().activeTool).toBe('POINTER');
  });

  it('lets a focused button handle Space itself', () => {
    renderHook(() => useKeyboardShortcuts(true));
    const button = document.createElement('button');
    document.body.appendChild(button);

    fireEvent.keyDown(button, { key: ' ', code: 'Space' });
    expect(useEngineStore.getState().timeScale).toBe(1);

    button.remove();
  });
});
