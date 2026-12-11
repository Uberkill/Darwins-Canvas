import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useTerrainPainter } from './useTerrainPainter';
import { TerrainGenerator } from '../utils/terrainGenerator';
import { worldRef } from '../engine/worldRef';

vi.mock('../utils/terrainGenerator', () => ({
  TerrainGenerator: {
    generateAsync: vi.fn(),
  }
}));

vi.mock('../engine/worldRef', () => ({
  TERRAIN_CELL_SIZE: 10,
  worldRef: {
    current: {
      scratchpad: {
        terrain: undefined,
        terrainWidth: 0,
        terrainHeight: 0,
      },
      flags: {
        terrainChanged: false,
      }
    }
  }
}));

describe('useTerrainPainter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    worldRef.current.scratchpad.terrain = undefined;
    worldRef.current.scratchpad.terrainWidth = 0;
    worldRef.current.scratchpad.terrainHeight = 0;
    worldRef.current.flags.terrainChanged = false;
  });

  const defaultProps = {
    worldDims: { w: 100, h: 100 },
    minimapScale: 1,
    activeBrush: 'DIRT' as any,
    brushSize: 2,
    isPaintingAllowed: true,
  };

  it('initializes terrain arrays', () => {
    const { result } = renderHook(() => useTerrainPainter(defaultProps));
    expect(result.current.draftTerrainRef.current).not.toBeNull();
    // 100 / 10 = 10, 10x10 = 100 cells
    expect(result.current.draftTerrainRef.current?.length).toBe(100);
  });

  it('generates procedural terrain', async () => {
    (TerrainGenerator.generateAsync as any).mockImplementation(async (_tw: number, _th: number, _type: string, cb: Function) => {
      cb(new Uint8Array(100).fill(1), 5); // Simulating progress callback
      return new Uint8Array(100).fill(1);
    });
    
    const { result, unmount } = renderHook(() => useTerrainPainter(defaultProps));
    
    await act(async () => {
      await result.current.generateProcedural('pangaea');
    });

    expect(TerrainGenerator.generateAsync).toHaveBeenCalled();
    expect(result.current.draftTerrainRef.current?.[0]).toBe(1);

    // Call cancelGeneration to test cancel logic inside finally block
    act(() => {
      result.current.cancelGeneration();
    });

    // Unmount to trigger useEffect cleanup
    unmount();
  });

  it('clears the generating state when generation is cancelled', async () => {
    let resolveGeneration: (value: null) => void = () => {};
    (TerrainGenerator.generateAsync as any).mockImplementation(() => new Promise((resolve) => {
      resolveGeneration = resolve;
    }));

    const { result } = renderHook(() => useTerrainPainter(defaultProps));

    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = result.current.generateProcedural('pangaea');
    });
    expect(result.current.isGenerating).toBe(true);

    act(() => {
      result.current.cancelGeneration();
    });
    // The aborted run's finally block is skipped, so cancel itself must clear it.
    expect(result.current.isGenerating).toBe(false);

    await act(async () => {
      resolveGeneration(null);
      await pending;
    });
    expect(result.current.isGenerating).toBe(false);
  });

  it('handles procedural generation error', async () => {    vi.spyOn(console, 'error').mockImplementation(() => {});
    (TerrainGenerator.generateAsync as any).mockRejectedValue(new Error('Generation failed'));
    
    const { result } = renderHook(() => useTerrainPainter(defaultProps));
    
    await act(async () => {
      await result.current.generateProcedural('pangaea');
    });

    expect(console.error).toHaveBeenCalled();
    expect(result.current.isGenerating).toBe(false);
  });

  it('clears canvas', () => {
    const { result } = renderHook(() => useTerrainPainter(defaultProps));
    
    act(() => {
      result.current.clearCanvas();
    });
    
    expect(result.current.draftTerrainRef.current?.[0]).toBe(2); // GRASS is 2
    expect(result.current.isDirty).toBe(false);
  });

  it('commits terrain to worldRef', () => {
    const { result } = renderHook(() => useTerrainPainter(defaultProps));
    
    // Set dirty
    act(() => {
      result.current.setIsDirty(true);
      result.current.isDirtyRef.current = true;
    });

    worldRef.current.scratchpad.terrain = new Uint8Array(100);
    worldRef.current.scratchpad.terrainWidth = 10;
    worldRef.current.scratchpad.terrainHeight = 10;
    
    act(() => {
      result.current.commitTerrain();
    });
    
    expect(worldRef.current.flags.terrainChanged).toBe(true);
    expect(result.current.isDirty).toBe(false);
  });

  it('cancels generation', () => {
    const { result } = renderHook(() => useTerrainPainter(defaultProps));
    
    act(() => {
      result.current.cancelGeneration();
    });
    // This increments an internal ref, hard to assert directly without inspecting, 
    // but we can ensure it doesn't throw.
  });

  it('handles pointer events for painting', () => {
    const { result } = renderHook(() => useTerrainPainter(defaultProps));
    
    const mockCanvas = document.createElement('canvas');
    mockCanvas.width = 10;
    mockCanvas.height = 10;
    Object.defineProperty(mockCanvas, 'offsetWidth', { value: 10 });
    Object.defineProperty(mockCanvas, 'offsetHeight', { value: 10 });
    mockCanvas.getContext = vi.fn().mockReturnValue({
      fillRect: vi.fn(),
    }) as any;
    
    (result.current.canvasRef as any).current = mockCanvas;

    const mockCursor = document.createElement('div');
    (result.current.cursorRef as any).current = mockCursor;

    const mockEvent = {
      clientX: 50,
      clientY: 50,
      nativeEvent: { offsetX: 5, offsetY: 5 },
      target: { setPointerCapture: vi.fn(), releasePointerCapture: vi.fn() },
      pointerId: 1
    } as any;

    act(() => {
      result.current.handlers.onPointerEnter();
    });
    
    act(() => {
      result.current.handlers.onPointerDown(mockEvent);
    });

    expect(result.current.isDirty).toBe(true);
    
    act(() => {
      result.current.handlers.onPointerMove(mockEvent);
    });

    act(() => {
      result.current.handlers.onPointerUp(mockEvent);
    });

    act(() => {
      result.current.handlers.onPointerLeave();
    });
    
    // Test leave while painting
    act(() => {
      result.current.handlers.onPointerDown(mockEvent);
    });
    act(() => {
      result.current.handlers.onPointerLeave();
    });
  });

  it('provides a cancellation callback to generateAsync', async () => {
    let passedCancelCb: Function | undefined;
    (TerrainGenerator.generateAsync as any).mockImplementation(async (_tw: number, _th: number, _type: string, _cb: Function, cancelCb: Function) => {
      passedCancelCb = cancelCb;
      return new Uint8Array(100).fill(1);
    });
    
    const { result } = renderHook(() => useTerrainPainter(defaultProps));
    
    await act(async () => {
      await result.current.generateProcedural('pangaea');
    });

    expect(passedCancelCb).toBeDefined();
    if (passedCancelCb) {
      expect(passedCancelCb()).toBe(false); // Initially false
      act(() => {
        result.current.cancelGeneration();
      });
      expect(passedCancelCb()).toBe(true); // True after cancel
    }
  });

  it('does nothing when committing a clean draft', () => {
    const { result } = renderHook(() => useTerrainPainter(defaultProps));

    let applied = true;
    act(() => { applied = result.current.commitTerrain(); });

    expect(applied).toBe(false);
  });

  it('refuses to commit when the live terrain dimensions no longer match', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = renderHook(() => useTerrainPainter(defaultProps));
    act(() => {
      result.current.isDirtyRef.current = true;
    });
    worldRef.current.scratchpad.terrain = new Uint8Array(100);
    worldRef.current.scratchpad.terrainWidth = 5; // draft is 10
    worldRef.current.scratchpad.terrainHeight = 10;

    let applied = true;
    act(() => { applied = result.current.commitTerrain(); });

    expect(applied).toBe(false);
    expect(warn).toHaveBeenCalled();
    // The draft stays dirty: it is the user's only copy.
    expect(result.current.isDirtyRef.current).toBe(true);
    warn.mockRestore();
  });

  it('renders rock and unknown cells on the minimap', () => {
    const { result } = renderHook(() => useTerrainPainter(defaultProps));
    const mockCanvas = document.createElement('canvas');
    mockCanvas.width = 10;
    mockCanvas.height = 10;
    const ctx = { fillRect: vi.fn(), fillStyle: '' };
    mockCanvas.getContext = vi.fn().mockReturnValue(ctx) as any;
    (result.current.canvasRef as any).current = mockCanvas;

    result.current.draftTerrainRef.current!.fill(3);
    act(() => { result.current.renderMinimap(); });
    expect(ctx.fillStyle).toBe('#979A9E'); // ROCK

    result.current.draftTerrainRef.current!.fill(9);
    act(() => { result.current.renderMinimap(); });
    expect(ctx.fillStyle).toBe('#D6A675'); // unknown falls back to DIRT

    result.current.draftTerrainRef.current!.fill(4);
    act(() => { result.current.renderMinimap(); });
    expect(ctx.fillStyle).toBe('#2F6B3A'); // THICKET
  });

  it('preserves the draft across a resize', () => {
    const { result, rerender } = renderHook(
      ({ dims }) => useTerrainPainter({ ...defaultProps, worldDims: dims }),
      { initialProps: { dims: { w: 100, h: 100 } } },
    );
    result.current.draftTerrainRef.current![0] = 3;

    rerender({ dims: { w: 200, h: 100 } });

    expect(result.current.draftTerrainRef.current).toHaveLength(200);
    expect(result.current.draftTerrainRef.current![0]).toBe(3);
  });

  it('seeds a new draft from matching live terrain', () => {
    worldRef.current.scratchpad.terrain = new Uint8Array(100).fill(1);
    worldRef.current.scratchpad.terrainWidth = 10;
    worldRef.current.scratchpad.terrainHeight = 10;

    const { result } = renderHook(() => useTerrainPainter(defaultProps));

    expect(result.current.draftTerrainRef.current![0]).toBe(1);
  });

  it('ignores pointer events without a native event', () => {
    const { result } = renderHook(() => useTerrainPainter(defaultProps));
    const bare = { clientX: 1, clientY: 1, pointerId: 1, target: { setPointerCapture: vi.fn(), releasePointerCapture: vi.fn() } } as any;

    expect(() => {
      act(() => { result.current.handlers.onPointerDown(bare); });
      act(() => { result.current.handlers.onPointerMove(bare); });
    }).not.toThrow();
  });

  it('does not paint while a generation is running', async () => {
    (TerrainGenerator.generateAsync as any).mockImplementation(() => new Promise(() => {}));
    const { result } = renderHook(() => useTerrainPainter(defaultProps));
    act(() => { void result.current.generateProcedural('pangaea'); });
    const setCapture = vi.fn();
    const event = {
      clientX: 1, clientY: 1, pointerId: 1,
      nativeEvent: { offsetX: 1, offsetY: 1 },
      target: { setPointerCapture: setCapture, releasePointerCapture: vi.fn() },
    } as any;

    act(() => { result.current.handlers.onPointerDown(event); });

    expect(setCapture).not.toHaveBeenCalled();
    act(() => { result.current.cancelGeneration(); });
  });

  it('does not generate for zero dimensions', async () => {
    (TerrainGenerator.generateAsync as any).mockClear();
    const { result } = renderHook(() => useTerrainPainter({ ...defaultProps, worldDims: { w: 0, h: 0 } }));

    await act(async () => { await result.current.generateProcedural('pangaea'); });

    expect(TerrainGenerator.generateAsync).not.toHaveBeenCalled();
  });

  it('ignores progress updates from a cancelled generation', async () => {
    let progressCb: ((terrain: Uint8Array, rows: number) => void) | undefined;
    let resolveGeneration: (value: null) => void = () => {};
    (TerrainGenerator.generateAsync as any).mockImplementation((_tw: number, _th: number, _type: string, cb: (t: Uint8Array, r: number) => void) => {
      progressCb = cb;
      return new Promise((resolve) => { resolveGeneration = resolve; });
    });
    const { result } = renderHook(() => useTerrainPainter(defaultProps));
    let pending: Promise<void> = Promise.resolve();
    act(() => { pending = result.current.generateProcedural('pangaea'); });

    act(() => { result.current.cancelGeneration(); });
    progressCb?.(new Uint8Array(100).fill(3), 5);

    expect(result.current.draftTerrainRef.current![0]).toBe(2); // untouched grass
    await act(async () => { resolveGeneration(null); await pending; });
  });
});
