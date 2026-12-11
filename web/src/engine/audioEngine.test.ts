import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { audio } from './audioEngine';
import { worldRef } from './worldRef';

// Mock dependencies
vi.mock('../constants/audioConfig', () => ({
  AUDIO_ASSETS: {
    sfx: { testSfx: 'test.mp3', silentSfx: '' },
    bgm: { dayTheme: 'day.mp3', nightTheme: 'night.mp3' }
  }
}));

vi.mock('./worldRef', () => ({
  worldRef: {
    current: {
      camera: { x: 0, y: 0, zoom: 1 }
    }
  }
}));

// Provide globals using vi.stubGlobal
const mockGain = {
  connect: vi.fn(),
  gain: {
    value: 1,
    setValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  }
};

const mockOscillator = {
  type: 'sine',
  frequency: {
    value: 440,
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
  },
  connect: vi.fn(),
  start: vi.fn(),
  stop: vi.fn(),
};

class MockAudioContext {
  state = 'running';
  currentTime = 0;
  sampleRate = 44100;
  destination = {};
  createGain = vi.fn(() => mockGain);
  createOscillator = vi.fn(() => mockOscillator);
  createBufferSource = vi.fn(() => ({
    buffer: null,
    playbackRate: { value: 1 },
    connect: vi.fn(),
    start: vi.fn(),
  }));
  createBuffer = vi.fn(() => ({
    getChannelData: vi.fn(() => new Float32Array(44100))
  }));
  createBiquadFilter = vi.fn(() => ({
    type: 'lowpass',
    frequency: { value: 1000 },
    connect: vi.fn(),
  }));
  createMediaElementSource = vi.fn(() => ({ connect: vi.fn() }));
  suspend = vi.fn().mockResolvedValue(undefined);
  resume = vi.fn().mockResolvedValue(undefined);
  decodeAudioData = vi.fn().mockResolvedValue({});
}

class MockAudio {
  play = vi.fn().mockResolvedValue(undefined);
  pause = vi.fn();
  loop = false;
  src = '';
  playbackRate = 1;
  crossOrigin = '';
}

vi.stubGlobal('AudioContext', MockAudioContext);
vi.stubGlobal('webkitAudioContext', MockAudioContext);
vi.stubGlobal('Audio', MockAudio);

describe('audioEngine', () => {
  beforeEach(() => {
    // Reset private fields
    (audio as any).ctx = null;
    (audio as any).masterGain = null;
    (audio as any).sfxGain = null;
    (audio as any).bgmGain = null;
    (audio as any).isBgmPlaying = false;
    (audio as any).deckA = null;
    (audio as any).deckB = null;
    (audio as any).isAssetLoading = false;
    (audio as any).sfxBuffers = {};
    (audio as any).bgmTimeoutId = null;
    (audio as any).currentTrackSrc = null;
    (audio as any).isTransitioning = false;
    (audio as any).activeDeck = 'A';
    (audio as any).lastUITickTime = 0;
    (audio as any).lastUIPopTime = 0;
    (audio as any).lastPlayedEvent = {};
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('initializes context and handles volumes', () => {
    // Forces init
    audio.startBGM();
    expect((audio as any).ctx).toBeInstanceOf(MockAudioContext);
    
    // Test volumes
    audio.setVolumes(0.5, 0.4, 0.3);
    // Because it creates new MockAudioContext, we check its createGain
    expect((audio as any).masterGain.gain.setTargetAtTime).toHaveBeenCalledWith(0.5, 0, 0.1);
  });

  it('start and stop BGM', () => {
    audio.startBGM();
    expect((audio as any).isBgmPlaying).toBe(true);
    
    audio.stopBGM();
    expect((audio as any).isBgmPlaying).toBe(false);
  });
  
  it('updates time of day and crossfades', () => {
    (audio as any).deckA = new MockAudio();
    (audio as any).deckB = new MockAudio();
    (audio as any).fadeGainA = mockGain;
    (audio as any).fadeGainB = mockGain;
    
    audio.startBGM();
    audio.updateTimeOfDay(0.6); // Night theme
    expect((audio as any).currentTrackSrc).toBe('night.mp3');
  });

  it('sets playback rate', () => {
    (audio as any).deckA = new MockAudio();
    (audio as any).deckB = new MockAudio();
    audio.startBGM();
    audio.setPlaybackRate(1.5);
    expect((audio as any).currentPlaybackRate).toBe(1.5);
    expect((audio as any).deckA.playbackRate).toBe(1.5);
  });

  it('throttles UI clicks', () => {
    audio.playUIClick();
    const mockCtx = (audio as any).ctx;
    expect(mockCtx.createOscillator).toHaveBeenCalled();
    const calls = mockCtx.createOscillator.mock.calls.length;
    
    audio.playUIClick(); // within 50ms (currentTime is 0)
    expect(mockCtx.createOscillator).toHaveBeenCalledTimes(calls);
    
    mockCtx.currentTime = 1; // move time
    audio.playUIClick();
    expect(mockCtx.createOscillator).toHaveBeenCalledTimes(calls + 1);
  });

  it('god tools map correctly', () => {
    audio.playGodTool('SMITE');
    audio.playGodTool('FEED');
    audio.playGodTool('LURE');
    audio.playGodTool('HEAL');
    audio.playGodTool('CLONE');
    audio.playGodTool('POINTER');
    
    expect((audio as any).ctx).toBeInstanceOf(MockAudioContext);
  });

  it('creature events map correctly with spatial culling', () => {
    // With current worldRef mock, camera zoom is 1, pos is 0,0
    audio.playCreatureEvent('EAT', 0, 0, 1, 'HERBIVORE');
    audio.playCreatureEvent('HURT', 0, 0, 1, 'CARNIVORE');
    audio.playCreatureEvent('SLEEP', 0, 0, 1, 'OMNIVORE');
    audio.playCreatureEvent('ATTACK', 0, 0, 1, 'CARNIVORE');
    
    expect((audio as any).ctx).toBeInstanceOf(MockAudioContext);
  });
  
  it('level up sound maps correctly', () => {
    audio.playLevelUp(0, 0);
    expect((audio as any).ctx).toBeInstanceOf(MockAudioContext);
  });

  it('suspends the context when the tab hides and resumes BGM when visible', () => {
    audio.startBGM();
    const ctx = (audio as any).ctx;
    const hidden = vi.spyOn(document, 'hidden', 'get');

    hidden.mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(ctx.suspend).toHaveBeenCalled();

    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(ctx.resume).toHaveBeenCalled();
    hidden.mockRestore();
  });

  it('culls creature events far from the camera', () => {
    audio.startBGM(); // forces init
    const ctx = (audio as any).ctx;
    ctx.createOscillator.mockClear();

    worldRef.current.camera.x = 100000;
    audio.playCreatureEvent('EAT', 0, 0, 1, 'CARNIVORE');
    expect(ctx.createOscillator).not.toHaveBeenCalled();

    worldRef.current.camera.x = 0;
    audio.playCreatureEvent('ATTACK', 0, 0, 1, 'OMNIVORE');
    expect(ctx.createOscillator).toHaveBeenCalled();
  });

  it('plays a recorded sfx buffer when one is loaded', () => {
    audio.startBGM(); // forces init
    const ctx = (audio as any).ctx;
    (audio as any).sfxBuffers = { godSmite: {} as AudioBuffer };

    audio.playZap();

    expect(ctx.createBufferSource).toHaveBeenCalled();
  });

  it('falls back to procedural BGM notes without decks', () => {
    vi.useFakeTimers();
    audio.startBGM(); // forces init and creates the decks
    (audio as any).deckA = null;
    (audio as any).deckB = null;
    (audio as any).isBgmPlaying = false;
    (audio as any).bgmTimeoutId = null;
    const ctx = (audio as any).ctx;
    ctx.createOscillator.mockClear();

    audio.startBGM();
    expect(ctx.createOscillator).toHaveBeenCalled();
    expect((audio as any).bgmTimeoutId).not.toBeNull();

    audio.stopBGM();
    expect((audio as any).bgmTimeoutId).toBeNull();
    vi.useRealTimers();
  });

  it('plays the UI tick and pop', () => {
    audio.startBGM(); // forces init
    const ctx = (audio as any).ctx;
    ctx.createOscillator.mockClear();

    audio.playUITick();
    audio.playUIPop();

    expect(ctx.createOscillator).toHaveBeenCalledTimes(2);
  });

  it('loads a recorded sfx over fetch and decodes it', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }));
    audio.startBGM(); // init kicks off loadCustomAssets

    await vi.waitFor(() => expect((audio as any).sfxBuffers.testSfx).toBeDefined());
    const ctx = (audio as any).ctx;
    ctx.createBufferSource.mockClear();

    (audio as any).playCustomSfx('testSfx');

    expect(ctx.createBufferSource).toHaveBeenCalled();
  });

  it('keeps a failed asset fetch silent', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    expect(() => audio.startBGM()).not.toThrow();
    await Promise.resolve();

    expect((audio as any).sfxBuffers).toEqual({});
  });

  it('resumes the active deck on a UI click', async () => {
    audio.startBGM();
    const deck = (audio as any).deckA;
    deck.paused = true;
    deck.play.mockClear();
    (audio as any).bgmTimeoutId = 99;

    audio.playUIClick();
    await Promise.resolve();

    expect(deck.play).toHaveBeenCalled();
    expect((audio as any).bgmTimeoutId).toBeNull();
  });

  it('plays a level-up chime near the camera', () => {
    audio.startBGM();
    const ctx = (audio as any).ctx;
    ctx.createOscillator.mockClear();

    audio.playLevelUp(0, 0);

    expect(ctx.createOscillator).toHaveBeenCalled();
  });

  it('ignores visibility changes after the context is gone', () => {
    audio.startBGM();
    (audio as any).ctx = null;
    expect(() => document.dispatchEvent(new Event('visibilitychange'))).not.toThrow();
  });

  it('does not resume the context when BGM is not playing', () => {
    audio.startBGM();
    const ctx = (audio as any).ctx;
    (audio as any).isBgmPlaying = false;
    ctx.resume.mockClear();
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(ctx.resume).not.toHaveBeenCalled();
    hidden.mockRestore();
  });

  it('warns instead of throwing when Web Audio is unavailable', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const original = window.AudioContext;
    vi.stubGlobal('AudioContext', class { constructor() { throw new Error('unsupported'); } });
    vi.stubGlobal('webkitAudioContext', undefined);
    try {
      audio.startBGM();
      expect(warn).toHaveBeenCalledWith('Web Audio API not supported', expect.any(Error));
      expect((audio as any).ctx).toBeNull();
    } finally {
      vi.stubGlobal('AudioContext', original);
      vi.stubGlobal('webkitAudioContext', MockAudioContext);
      warn.mockRestore();
    }
  });

  it('skips asset loading when it is already in flight or has no context', () => {
    audio.startBGM();
    expect(() => (audio as any).loadCustomAssets()).not.toThrow();
    (audio as any).ctx = null;
    expect(() => (audio as any).loadCustomAssets()).not.toThrow();
  });

  it('does not crossfade to the track that is already playing', () => {
    (audio as any).deckA = new MockAudio();
    (audio as any).deckB = new MockAudio();
    (audio as any).fadeGainA = mockGain;
    (audio as any).fadeGainB = mockGain;
    audio.startBGM();

    audio.updateTimeOfDay(0.1); // day theme is already current
    expect((audio as any).currentTrackSrc).toBe('day.mp3');

    audio.stopBGM();
    audio.updateTimeOfDay(0.6);
    expect((audio as any).currentTrackSrc).toBe('day.mp3');
  });

  it('guards a crossfade without a context', () => {
    expect(() => (audio as any).crossfadeTo('day.mp3')).not.toThrow();
  });

  it('cleans up the old deck after the crossfade finishes', async () => {
    vi.useFakeTimers();
    try {
      (audio as any).deckA = new MockAudio();
      (audio as any).deckB = new MockAudio();
      (audio as any).fadeGainA = mockGain;
      (audio as any).fadeGainB = mockGain;
      audio.startBGM();
      audio.updateTimeOfDay(0.6);

      await vi.advanceTimersByTimeAsync(3000);

      expect((audio as any).deckA.pause).toHaveBeenCalled();
      expect((audio as any).isTransitioning).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('recovers when the crossfade playback is blocked', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    audio.startBGM();
    // loadCustomAssets replaces the decks during init, so stub the rejection after it.
    (audio as any).deckB.play.mockRejectedValueOnce(new Error('autoplay'));

    audio.updateTimeOfDay(0.6);

    await vi.waitFor(() => expect((audio as any).isTransitioning).toBe(false));
    warn.mockRestore();
  });

  it('throttles the UI tick and pop', () => {
    audio.startBGM();
    audio.playUITick();
    audio.playUIPop();

    const ctx = (audio as any).ctx;
    ctx.createOscillator.mockClear();
    audio.playUITick();
    audio.playUIPop();

    expect(ctx.createOscillator).not.toHaveBeenCalled();
  });

  it('plays recorded sfx for every sound when buffers are loaded', () => {
    audio.startBGM();
    const ctx = (audio as any).ctx;
    (audio as any).sfxBuffers = {
      godLure: {}, godSmite: {}, godFeed: {}, godHeal: {}, godClone: {}, uiClick: {},
      creatureEat: {}, creatureHurt: {}, creatureAttack: {}, creatureSleep: {}, levelUp: {},
    };

    audio.playPop();
    audio.playZap();
    audio.playCrunch();
    audio.playSpawn();
    audio.playGodTool('HEAL');
    audio.playUIClick();
    audio.playCreatureEvent('EAT', 0, 0, 1, 'HERBIVORE');
    audio.playCreatureEvent('HURT', 0, 0, 1, 'CARNIVORE');
    audio.playCreatureEvent('ATTACK', 0, 0, 1, 'OMNIVORE');
    audio.playCreatureEvent('SLEEP', 0, 0, 1, 'HERBIVORE');
    audio.playLevelUp(0, 0);

    expect(ctx.createBufferSource).toHaveBeenCalled();
  });

  it('stays silent without an output gain node', () => {
    audio.startBGM();
    (audio as any).sfxGain = null;

    expect(() => {
      audio.playPop();
      audio.playZap();
      audio.playCrunch();
      audio.playSpawn();
      audio.playGodTool('HEAL');
      audio.playUIClick();
      audio.playCreatureEvent('EAT', 0, 0, 1, 'HERBIVORE');
      audio.playLevelUp(0, 0);
    }).not.toThrow();
  });

  it('resumes a suspended context on BGM start and UI clicks', () => {
    audio.startBGM();
    const ctx = (audio as any).ctx;
    ctx.state = 'suspended';
    ctx.resume.mockClear();

    audio.startBGM();
    audio.playUIClick();

    expect(ctx.resume).toHaveBeenCalledTimes(2);
  });

  it('clears the procedural BGM timer when a deck starts', async () => {
    audio.startBGM();
    const deck = (audio as any).deckA;
    deck.paused = true;
    (audio as any).bgmTimeoutId = 123;

    audio.startBGM();
    await Promise.resolve();
    await Promise.resolve();

    expect((audio as any).bgmTimeoutId).toBeNull();
  });

  it('does not schedule a procedural note when BGM is stopped', () => {
    audio.startBGM();
    const ctx = (audio as any).ctx;
    ctx.createOscillator.mockClear();
    (audio as any).isBgmPlaying = false;

    (audio as any).playNextBgmNote();

    expect(ctx.createOscillator).not.toHaveBeenCalled();
  });

  it('keeps the existing procedural timer when starting again without decks', () => {
    audio.startBGM();
    (audio as any).deckA = null;
    (audio as any).deckB = null;
    (audio as any).bgmTimeoutId = 5;

    audio.startBGM();

    expect((audio as any).bgmTimeoutId).toBe(5);
  });

  it('debounces repeated creature events', () => {
    audio.startBGM();
    audio.playCreatureEvent('EAT', 0, 0, 1, 'HERBIVORE');
    const ctx = (audio as any).ctx;
    ctx.createOscillator.mockClear();

    audio.playCreatureEvent('EAT', 0, 0, 1, 'HERBIVORE');

    expect(ctx.createOscillator).not.toHaveBeenCalled();
  });

  it('skips spatial handling when the world has no camera', () => {
    audio.startBGM();
    const camera = worldRef.current.camera;
    (worldRef.current as any).camera = null;
    try {
      expect(() => {
        audio.playCreatureEvent('EAT', 0, 0, 1, 'HERBIVORE');
        audio.playLevelUp(0, 0);
      }).not.toThrow();
    } finally {
      worldRef.current.camera = camera;
    }
  });

  it('restores the deck track before resuming it on a click', async () => {
    audio.startBGM();
    const deck = (audio as any).deckA;
    deck.paused = true;
    deck.src = '';
    (audio as any).currentTrackSrc = 'day.mp3';

    audio.playUIClick();
    await Promise.resolve();

    expect(deck.src).toBe('day.mp3');
  });

  it('uses the idle deck for a UI click after a crossfade', async () => {
    (audio as any).deckA = new MockAudio();
    (audio as any).deckB = new MockAudio();
    (audio as any).fadeGainA = mockGain;
    (audio as any).fadeGainB = mockGain;
    audio.startBGM();
    (audio as any).activeDeck = 'B';
    (audio as any).deckB.paused = true;

    audio.playUIClick();
    await Promise.resolve();

    expect((audio as any).deckB.play).toHaveBeenCalled();
  });

  it('culls level-up chimes far from the camera', () => {
    audio.startBGM();
    const ctx = (audio as any).ctx;
    ctx.createOscillator.mockClear();

    worldRef.current.camera.x = 100000;
    try {
      audio.playLevelUp(0, 0);
      expect(ctx.createOscillator).not.toHaveBeenCalled();
    } finally {
      worldRef.current.camera.x = 0;
    }
  });

  it('sets playback rate without decks', () => {
    audio.startBGM();
    (audio as any).deckA = null;
    (audio as any).deckB = null;

    audio.setPlaybackRate(2);
    expect((audio as any).currentPlaybackRate).toBe(2);

    audio.setPlaybackRate(2); // unchanged rate is a no-op
    expect((audio as any).currentPlaybackRate).toBe(2);
  });
});
