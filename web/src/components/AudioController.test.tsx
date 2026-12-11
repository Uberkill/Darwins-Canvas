import { render } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AudioController } from './AudioController';
import { audio } from '../engine/audioEngine';
import { useEngineStore } from '../store/useEngineStore';
import { useUIStore } from '../store/useUIStore';
import { useSettingsStore } from '../store/useSettingsStore';

vi.mock('../engine/audioEngine', () => ({
  audio: { setPlaybackRate: vi.fn(), setVolumes: vi.fn() },
}));

describe('AudioController', () => {
  beforeEach(() => {
    useEngineStore.setState({ timeScale: 1 });
    useUIStore.setState({
      isPanelOpen: false,
      isTutorialOpen: false,
      isPauseMenuOpen: false,
      isOnboardingOpen: false,
    });
    useSettingsStore.setState({ masterVolume: 0.4, sfxVolume: 0.3, musicVolume: 0.2 });
    vi.clearAllMocks();
  });

  it('maps the simulation speed to the music playback rate', () => {
    const { rerender } = render(<AudioController isPlaying />);
    expect(audio.setPlaybackRate).toHaveBeenLastCalledWith(1);

    useEngineStore.setState({ timeScale: 2 });
    rerender(<AudioController isPlaying />);
    expect(audio.setPlaybackRate).toHaveBeenLastCalledWith(1.5);

    useEngineStore.setState({ timeScale: 10 });
    rerender(<AudioController isPlaying />);
    expect(audio.setPlaybackRate).toHaveBeenLastCalledWith(2);
  });

  it('keeps music at normal speed while a panel pauses the game', () => {
    useUIStore.setState({ isPanelOpen: true });

    render(<AudioController isPlaying />);

    expect(audio.setPlaybackRate).toHaveBeenCalledWith(1);
  });

  it('mutes while the tab is hidden and restores the saved volumes', () => {
    render(<AudioController isPlaying />);
    const hidden = vi.spyOn(document, 'hidden', 'get');

    hidden.mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(audio.setVolumes).toHaveBeenLastCalledWith(0, 0, 0);

    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(audio.setVolumes).toHaveBeenLastCalledWith(0.4, 0.3, 0.2);
    hidden.mockRestore();
  });

  it('stops listening when unmounted', () => {
    const remove = vi.spyOn(document, 'removeEventListener');
    const { unmount } = render(<AudioController isPlaying />);

    unmount();

    expect(remove).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
    remove.mockRestore();
  });
});
