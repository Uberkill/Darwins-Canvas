
import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { TitleScreen } from './TitleScreen';
import { useSaves } from '../hooks/useSaves';
import { worldRef } from '../engine/worldRef';
import { useUIStore } from '../store/useUIStore';
import { useEngineStore } from '../store/useEngineStore';
import { SCENARIOS } from '../features/scenarios/scenarioDefinitions';
import { startScenario } from '../features/scenarios/startScenario';

// Mock audio
vi.mock('../engine/audioEngine', () => ({
  audio: {
    startBGM: vi.fn(),
    playUIClick: vi.fn(),
  }
}));

// Mock hooks
vi.mock('../hooks/useSaves', () => ({
  useSaves: vi.fn(),
}));

vi.mock('../store/useUIStore', () => {
  const storeFn = vi.fn((selector) => {
    if (typeof selector === 'function') {
      return vi.fn((_msg, cb) => cb()); // requestConfirm mock
    }
    return {
      getState: () => ({ 
        setTargetZoom: vi.fn(),
        isOnboardingOpen: false,
        openTutorial: vi.fn()
      })
    };
  });
  (storeFn as any).getState = () => ({
    setTargetZoom: vi.fn(),
    isOnboardingOpen: false,
    openTutorial: vi.fn()
  });
  return { useUIStore: storeFn };
});

vi.mock('../store/useEngineStore', () => {
  const storeFn = vi.fn((selector) => {
    if (typeof selector === 'function') {
      return selector({ pendingTitleMenu: null });
    }
    return undefined;
  });
  (storeFn as any).getState = () => ({
    setPendingMapName: vi.fn(),
    setPendingTitleMenu: vi.fn(),
  });
  return { useEngineStore: storeFn };
});

// Mock TerrainGenerator
vi.mock('../utils/terrainGenerator', () => ({
  TerrainGenerator: {
    generateAsync: vi.fn().mockResolvedValue(new Uint8Array(100)),
  }
}));

vi.mock('../features/scenarios/startScenario', () => ({
  startScenario: vi.fn().mockResolvedValue(undefined),
}));

// Mock components
vi.mock('./components/DoodleLayer', () => ({
  DoodleLayer: () => <div data-testid="doodle-layer" />
}));

vi.mock('./components/SettingsModal', () => ({
  SettingsModal: ({ onClose }: any) => <div data-testid="settings-modal"><button onClick={onClose}>Close Settings</button></div>
}));

vi.mock('./components/SaveSlotsModal', () => ({
  SaveSlotsModal: ({ mode, onPlay, onDelete }: any) => (
    <div data-testid="save-slots-modal">
      <span>{mode}</span>
      <button onClick={() => onPlay('slot_1', true)}>Play Slot 1 (New)</button>
      <button onClick={() => onPlay('slot_1', false)}>Play Slot 1 (Load)</button>
      <button onClick={(e) => onDelete(e, 'slot_1')}>Delete Slot 1</button>
    </div>
  )
}));

vi.mock('./components/PatchNotesModal', () => ({
  PatchNotesModal: ({ onClose }: any) => <div data-testid="patch-notes-modal"><button onClick={onClose}>Close Patch Notes</button></div>
}));

vi.mock('./components/WorldSetupModal', () => ({
  WorldSetupModal: ({ onStart, onClose }: any) => (
    <div data-testid="world-setup-modal">
      <button onClick={() => onStart(1, 'plains', 'Test')}>Start World</button>
      <button onClick={onClose}>Close Setup</button>
    </div>
  )
}));

describe('TitleScreen', () => {
  const mockOnPlay = vi.fn();
  
  beforeEach(() => {
    vi.clearAllMocks();
    (useSaves as any).mockReturnValue({
      saves: { slot_1: { name: 'Save 1' }, slot_2: null, slot_3: null },
      hasSaves: true,
      savesLoaded: true,
      mostRecentSlot: 'slot_1',
      executePlay: vi.fn().mockResolvedValue(true),
      removeSave: vi.fn(),
    });
  });

  it('renders continue and secondary buttons when saves exist', () => {
    render(<TitleScreen onPlay={mockOnPlay} />);
    expect(screen.getByText('Continue')).toBeInTheDocument();
    expect(screen.getByText('New Game')).toBeInTheDocument();
    expect(screen.getByText('Load Game')).toBeInTheDocument();
  });

  it('renders massive Play button when no saves exist', () => {
    (useSaves as any).mockReturnValue({
      saves: { slot_1: null, slot_2: null, slot_3: null },
      hasSaves: false,
      savesLoaded: true,
      mostRecentSlot: null,
      executePlay: vi.fn().mockResolvedValue(true),
      removeSave: vi.fn(),
    });
    render(<TitleScreen onPlay={mockOnPlay} />);
    expect(screen.getByText('Play')).toBeInTheDocument();
  });

  it('opens new game modal', () => {
    render(<TitleScreen onPlay={mockOnPlay} />);
    fireEvent.click(screen.getByText('New Game'));
    expect(screen.getByTestId('save-slots-modal')).toBeInTheDocument();
    expect(screen.getByText('NEW')).toBeInTheDocument();
  });

  it('opens load game modal', () => {
    render(<TitleScreen onPlay={mockOnPlay} />);
    fireEvent.click(screen.getByText('Load Game'));
    expect(screen.getByText('LOAD')).toBeInTheDocument();
  });

  it('opens patch notes', () => {
    render(<TitleScreen onPlay={mockOnPlay} />);
    fireEvent.click(screen.getByTitle('Patch Notes'));
    expect(screen.getByTestId('patch-notes-modal')).toBeInTheDocument();
  });

  it('opens settings', () => {
    render(<TitleScreen onPlay={mockOnPlay} />);
    fireEvent.click(screen.getByTitle('Settings'));
    expect(screen.getByTestId('settings-modal')).toBeInTheDocument();
  });
  
  it('handles play request flow for new game', async () => {
    vi.useFakeTimers();
    render(<TitleScreen onPlay={mockOnPlay} />);
    
    fireEvent.click(screen.getByText('New Game'));
    fireEvent.click(screen.getByText('Play Slot 1 (New)'));
    
    expect(screen.getByTestId('world-setup-modal')).toBeInTheDocument();
    
    await act(async () => {
      fireEvent.click(screen.getByText('Start World'));
      await Promise.resolve();
    });
    
    act(() => {
      vi.runAllTimers();
    });
    
    expect(mockOnPlay).toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('handles play request flow for load game', async () => {
    vi.useFakeTimers();
    render(<TitleScreen onPlay={mockOnPlay} />);
    
    fireEvent.click(screen.getByText('Load Game'));
    
    await act(async () => {
      fireEvent.click(screen.getByText('Play Slot 1 (Load)'));
      await Promise.resolve();
    });
    
    act(() => {
      vi.runAllTimers();
    });
    
    expect(mockOnPlay).toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('handles continue flow', async () => {
    vi.useFakeTimers();
    render(<TitleScreen onPlay={mockOnPlay} />);
    
    await act(async () => {
      fireEvent.click(screen.getByText('Continue'));
      await Promise.resolve();
    });
    
    act(() => {
      vi.runAllTimers();
    });
    
    expect(mockOnPlay).toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('handles frictionless play when no saves exist', async () => {
    vi.useFakeTimers();
    (useSaves as any).mockReturnValue({
      saves: { slot_1: null, slot_2: null, slot_3: null },
      hasSaves: false,
      savesLoaded: true,
      mostRecentSlot: null,
      executePlay: vi.fn().mockResolvedValue(true),
      removeSave: vi.fn(),
    });
    render(<TitleScreen onPlay={mockOnPlay} />);
    
    fireEvent.click(screen.getByText('Play'));
    
    // Goes straight to World Setup Modal
    expect(screen.getByTestId('world-setup-modal')).toBeInTheDocument();
    
    await act(async () => {
      fireEvent.click(screen.getByText('Start World'));
      await Promise.resolve();
    });
    
    act(() => {
      vi.runAllTimers();
    });
    
    expect(mockOnPlay).toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('handles delete save flow', () => {
    const mockRemoveSave = vi.fn();
    (useSaves as any).mockReturnValue({
      saves: { slot_1: { name: 'Save 1' } },
      hasSaves: true,
      savesLoaded: true,
      executePlay: vi.fn().mockResolvedValue(true),
      removeSave: mockRemoveSave,
    });
    render(<TitleScreen onPlay={mockOnPlay} />);
    
    fireEvent.click(screen.getByText('Load Game'));
    fireEvent.click(screen.getByText('Delete Slot 1'));
    
    // our mock UI store requestConfirm immediately calls the callback
    expect(mockRemoveSave).toHaveBeenCalledWith('slot_1');
  });

  it('does not enter the world when the load fails', async () => {
    (useSaves as any).mockReturnValue({
      saves: { slot_1: { name: 'Save 1' } },
      hasSaves: true,
      savesLoaded: true,
      mostRecentSlot: 'slot_1',
      executePlay: vi.fn().mockResolvedValue(false),
      removeSave: vi.fn(),
    });
    render(<TitleScreen onPlay={mockOnPlay} />);

    fireEvent.click(screen.getByText('Load Game'));
    await act(async () => {
      fireEvent.click(screen.getByText('Play Slot 1 (Load)'));
      await Promise.resolve();
    });

    expect(mockOnPlay).not.toHaveBeenCalled();
  });

  it('reports a thrown load error instead of entering the world', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    (useSaves as any).mockReturnValue({
      saves: { slot_1: { name: 'Save 1' } },
      hasSaves: true,
      savesLoaded: true,
      mostRecentSlot: 'slot_1',
      executePlay: vi.fn().mockRejectedValue(new Error('storage gone')),
      removeSave: vi.fn(),
    });
    render(<TitleScreen onPlay={mockOnPlay} />);

    fireEvent.click(screen.getByText('Load Game'));
    await act(async () => {
      fireEvent.click(screen.getByText('Play Slot 1 (Load)'));
      await Promise.resolve();
    });

    expect(error).toHaveBeenCalledWith('Failed to load ecosystem:', expect.any(Error));
    expect(mockOnPlay).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it('discards pre-generated terrain that no longer matches the world', async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    worldRef.current.scratchpad.preGeneratedTerrain = { tw: 9999, th: 9999, data: new Uint8Array(1) };
    render(<TitleScreen onPlay={mockOnPlay} />);

    fireEvent.click(screen.getByText('New Game'));
    fireEvent.click(screen.getByText('Play Slot 1 (New)'));
    await act(async () => {
      fireEvent.click(screen.getByText('Start World'));
      await Promise.resolve();
    });
    act(() => { vi.runAllTimers(); });

    expect(warn).toHaveBeenCalled();
    expect(worldRef.current.scratchpad.preGeneratedTerrain).toBeUndefined();
    expect(mockOnPlay).toHaveBeenCalled();
    warn.mockRestore();
    vi.useRealTimers();
  });

  it('opens the expedition picker from a saved game and starts one', async () => {
    vi.useFakeTimers();
    render(<TitleScreen onPlay={mockOnPlay} />);

    fireEvent.click(screen.getByText('Expeditions'));
    expect(screen.getByRole('heading', { name: 'Expeditions' })).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByText(SCENARIOS[0].name));
      await Promise.resolve();
    });
    act(() => { vi.runAllTimers(); });

    expect(startScenario).toHaveBeenCalled();
    expect(mockOnPlay).toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('stays on the title screen when an expedition fails to start', async () => {
    vi.useFakeTimers();
    vi.mocked(startScenario).mockRejectedValueOnce(new Error('boom'));
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<TitleScreen onPlay={mockOnPlay} />);

    fireEvent.click(screen.getByText('Expeditions'));
    await act(async () => {
      fireEvent.click(screen.getByText(SCENARIOS[0].name));
      await Promise.resolve();
    });
    act(() => { vi.runAllTimers(); });

    expect(error).toHaveBeenCalledWith('Failed to start expedition:', expect.any(Error));
    expect(mockOnPlay).not.toHaveBeenCalled();
    error.mockRestore();
    vi.useRealTimers();
  });

  it('warns when the saved worlds could not be read', () => {
    (useSaves as any).mockReturnValue({
      saves: {},
      hasSaves: false,
      savesLoaded: true,
      savesError: true,
      mostRecentSlot: null,
      executePlay: vi.fn(),
      removeSave: vi.fn(),
    });
    render(<TitleScreen onPlay={mockOnPlay} />);

    expect(screen.getByRole('status')).toHaveTextContent(/Could not read your saved worlds/);
  });

  it('closes a submenu with Escape', () => {
    render(<TitleScreen onPlay={mockOnPlay} />);
    fireEvent.click(screen.getByText('New Game'));
    expect(screen.getByTestId('save-slots-modal')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(screen.queryByTestId('save-slots-modal')).not.toBeInTheDocument();
  });

  it('closes the menu from its close button and from each modal', () => {
    render(<TitleScreen onPlay={mockOnPlay} />);

    fireEvent.click(screen.getByText('New Game'));
    fireEvent.click(screen.getByRole('button', { name: 'Close Menu' }));
    expect(screen.queryByTestId('save-slots-modal')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTitle('Settings'));
    fireEvent.click(screen.getByText('Close Settings'));
    expect(screen.queryByTestId('settings-modal')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTitle('Patch Notes'));
    fireEvent.click(screen.getByText('Close Patch Notes'));
    expect(screen.queryByTestId('patch-notes-modal')).not.toBeInTheDocument();
  });

  it('opens the field guide from its corner button', () => {
    const openTutorial = vi.fn();
    const store = useUIStore as any;
    const original = store.getState;
    store.getState = () => ({ setTargetZoom: vi.fn(), openTutorial });
    render(<TitleScreen onPlay={mockOnPlay} />);

    fireEvent.click(screen.getByRole('button', { name: 'Open Field Guide' }));

    expect(openTutorial).toHaveBeenCalled();
    store.getState = original;
  });

  it('closes the world setup and stays put when starting fails', async () => {
    (useSaves as any).mockReturnValue({
      saves: { slot_1: { name: 'Save 1' } },
      hasSaves: true,
      savesLoaded: true,
      mostRecentSlot: 'slot_1',
      executePlay: vi.fn().mockRejectedValue(new Error('storage gone')),
      removeSave: vi.fn(),
    });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<TitleScreen onPlay={mockOnPlay} />);

    fireEvent.click(screen.getByText('New Game'));
    fireEvent.click(screen.getByText('Play Slot 1 (New)'));
    await act(async () => {
      fireEvent.click(screen.getByText('Start World'));
      await Promise.resolve();
    });

    expect(error).toHaveBeenCalledWith('Failed to start ecosystem:', expect.any(Error));
    expect(mockOnPlay).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it('opens the expedition picker when there are no saves', () => {
    (useSaves as any).mockReturnValue({
      saves: {},
      hasSaves: false,
      savesLoaded: true,
      mostRecentSlot: null,
      executePlay: vi.fn(),
      removeSave: vi.fn(),
    });
    render(<TitleScreen onPlay={mockOnPlay} />);

    fireEvent.click(screen.getByText('Expeditions'));

    expect(screen.getByRole('heading', { name: 'Expeditions' })).toBeInTheDocument();
  });

  it('follows the pause menu back to a requested menu', () => {
    const store = useEngineStore as any;
    const original = store.getMockImplementation?.();
    const clear = vi.fn();
    store.mockImplementation((selector: any) => selector ? selector({ pendingTitleMenu: 'SCENARIOS' }) : undefined);
    store.getState = () => ({ setPendingTitleMenu: clear, setPendingMapName: vi.fn() });

    render(<TitleScreen onPlay={mockOnPlay} />);

    expect(screen.getByRole('heading', { name: 'Expeditions' })).toBeInTheDocument();
    expect(clear).toHaveBeenCalled();
    store.mockImplementation(original);
  });

  it('fades out with a farewell on quit', () => {
    vi.useFakeTimers();
    // jsdom actually tears down the document on window.close(); the app's
    // fallback is what we are testing here.
    const close = vi.spyOn(window, 'close').mockImplementation(() => {});
    const original = document.body.innerHTML;
    render(<TitleScreen onPlay={mockOnPlay} />);

    fireEvent.click(screen.getByTitle('Quit'));
    act(() => { vi.advanceTimersByTime(600); });

    expect(document.body.textContent).toContain("Thanks for playing Darwin's Canvas");
    document.body.innerHTML = original;
    close.mockRestore();
    vi.useRealTimers();
  });
});
