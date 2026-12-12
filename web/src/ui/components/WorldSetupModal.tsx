import { useState, useEffect, useRef, type CSSProperties } from 'react';
import { Check, X, Map, Droplets, Mountain, Globe2, Eraser, Loader2, Dices, Trees, Sprout, Pickaxe } from 'lucide-react';
import { type MapType } from '../../utils/terrainGenerator';
import { useTerrainPainter } from '../../hooks/useTerrainPainter';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { worldRef } from '../../engine/worldRef';
import { TERRAIN_CELL_SIZE } from '../../engine/worldRef';
import { getWorldWidth, getWorldHeight, CAMERA_TILT } from '../../constants';
import { useUIStore } from '../../store/useUIStore';
import './WorldSetupModal.css';

interface WorldSetupModalProps {
  onStart: (multiplier: number, mapType: MapType | 'custom', mapName: string) => void;
  onClose: () => void;
}

type TerrainType = 'WATER' | 'DIRT' | 'GRASS' | 'ROCK' | 'THICKET';

/** One source of truth for the terrain brushes: label, swatch and icon. */
const BRUSH_META: Record<TerrainType, { label: string; color: string; Icon: typeof Sprout }> = {
  GRASS:   { label: 'Grass',   color: '#84C270', Icon: Sprout },
  DIRT:    { label: 'Dirt',    color: '#D6A675', Icon: Pickaxe },
  WATER:   { label: 'Water',   color: '#4CA8D1', Icon: Droplets },
  ROCK:    { label: 'Rock',    color: '#979A9E', Icon: Mountain },
  THICKET: { label: 'Thicket', color: '#2F6B3A', Icon: Trees },
};

export function WorldSetupModal({ onStart, onClose }: WorldSetupModalProps) {
  const [multiplier, setMultiplier] = useState<number>(2);
  const [mapType, setMapType] = useState<MapType | 'custom'>('pangaea');
  const [mapName, setMapName] = useState<string>('My Ecosystem');
  
  const [activeBrush, setActiveBrush] = useState<TerrainType>('GRASS');
  const [brushSize, setBrushSize] = useState<number>(3);
  const containerRef = useRef<HTMLDivElement>(null);
  useFocusTrap(containerRef, true);

  // Recompute dimensions when the window resizes: the draft grid must match
  // the world that TitleScreen will build from the *current* window size,
  // otherwise pre-generated terrain is injected against stale dimensions.
  const [, setResizeTick] = useState(0);
  const isResizingRef = useRef(false);
  useEffect(() => {
    const onResize = () => {
      isResizingRef.current = true;
      setResizeTick((t) => t + 1);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Recompute dimensions every render from the current window size. The
  // object identity does not matter: consumers depend on worldDims.w/h.
  const worldDims = {
    w: getWorldWidth() * multiplier,
    h: getWorldHeight() * multiplier,
  };
  
  // Minimap scaling: epic maps shouldn't blow up the canvas element
  const minimapScale = 0.1 / multiplier; // keeps preview canvas size constant-ish

  const isPaintingAllowed = true;

  const {
    canvasRef,
    cursorRef,
    isDirtyRef,
    isGenerating,
    generateProcedural,
    cancelGeneration,
    clearCanvas,
    draftTerrainRef,
    handlers
  } = useTerrainPainter({
    worldDims,
    minimapScale,
    activeBrush,
    brushSize,
    isPaintingAllowed
  });

  // Keep stable refs to the latest versions of these callbacks.
  // This lets the useEffect depend only on [mapType, multiplier] so it doesn't
  // re-fire every time generateProcedural/clearCanvas get a new reference due to
  // worldDims changing — which caused isGenerating to get stuck at `true`.
  const generateProceduralRef = useRef(generateProcedural);
  generateProceduralRef.current = generateProcedural;
  const clearCanvasRef = useRef(clearCanvas);
  clearCanvasRef.current = clearCanvas;

  // Re-generate procedural map on scale, type or window-size change (unless custom)
  useEffect(() => {
    const isResize = isResizingRef.current;
    isResizingRef.current = false;

    if (mapType !== 'custom') {
      // Force clean generate so we don't prompt on scale change for procedural maps
      generateProceduralRef.current(mapType as MapType, true);
    } else if (!isResize) {
      // A resize must not erase hand-painted terrain; the painter hook
      // preserves the draft across dimension changes.
      clearCanvasRef.current();
    }
  }, [mapType, multiplier, worldDims.w, worldDims.h]);

  const handleStart = () => {
    // If painting, inject the custom map before starting
    if (draftTerrainRef.current) {
      // Directly assign draft to the scratchpad so that when TitleScreen initializes the game, it picks it up
      // Or we can let TitleScreen call TerrainGenerator for procedural... but since we generated a preview, 
      // we can just re-use the preview array for zero-loading screen start!
      // Actually, we must sync it to `worldRef` now so TitleScreen just sees it as "done".
      
      // We'll let TitleScreen do the formal updateWorldDimensions, but we'll stash the pre-generated terrain.
      // updateWorldDimensions re-initializes terrain, so TitleScreen injects this draft *after* it runs
      // (and only if the draft grid still matches the world dimensions).
      
      worldRef.current.scratchpad.preGeneratedTerrain = {
        data: draftTerrainRef.current,
        tw: Math.ceil(worldDims.w / TERRAIN_CELL_SIZE),
        th: Math.ceil(worldDims.h / TERRAIN_CELL_SIZE)
      };
    }
    onStart(multiplier, mapType, mapName || 'My Ecosystem');
  };

  const handleClose = () => {
    cancelGeneration();
    onClose();
  };

  useEscapeKey(true, handleClose);

  const requestConfirm = useUIStore(s => s.requestConfirm);

  const handleTypeSelect = (type: MapType | 'custom') => {
    if (isDirtyRef.current && mapType !== type) {
      requestConfirm(
        "Switching maps will overwrite your hand-painted changes. Continue?",
        () => setMapType(type)
      );
      return;
    }
    setMapType(type);
  };

  const handleScaleSelect = (newMultiplier: number) => {
    if (multiplier === newMultiplier) return;
    if (isDirtyRef.current) {
      requestConfirm(
        "Changing world size will overwrite your hand-painted changes. Continue?",
        () => setMultiplier(newMultiplier)
      );
    } else {
      setMultiplier(newMultiplier);
    }
  };

  const handleReRoll = () => {
    if (isDirtyRef.current) {
      requestConfirm(
        "Re-rolling will overwrite your hand-painted changes. Continue?",
        () => generateProceduralRef.current(mapType as MapType, true)
      );
    } else {
      generateProceduralRef.current(mapType as MapType, true);
    }
  };

  return (
    <>
      <div className="world-setup-backdrop">
        <div className="world-setup-modal" ref={containerRef} role="dialog" aria-modal="true" aria-label="World setup">
          
          <button className="close-modal-btn" onClick={handleClose} aria-label="Close world setup">
            <X size={24} />
          </button>

          {/* Left Panel: Preview */}
          <div className="world-setup-preview">
            <div className="world-setup-preview-header">
              {mapType === 'custom' ? 'Paint Your World' : 'Map Preview'}
            </div>
            
            <div className="world-setup-canvas-container">
              {isGenerating && (
                <div style={{ position: 'absolute', zIndex: 20, color: 'white', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                  <Loader2 size={32} className="lucide-spin" style={{ animation: 'spin 2s linear infinite' }} />
                  <span style={{ fontWeight: 800, textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>Generating...</span>
                </div>
              )}
              <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {/* The preview is squashed to the in-game camera tilt: the world
                    is drawn in 2.5D, so a portrait terrain grid reads as a wide
                    scene. Pointer mapping is proportional, so painting stays
                    exact; the brush cursor scales per axis to match. */}
                <div
                  className="world-setup-map"
                  style={{
                    '--map-w': worldDims.w,
                    '--map-h': worldDims.h * CAMERA_TILT,
                  } as CSSProperties}
                >
                  <canvas 
                    ref={canvasRef}
                    {...handlers}
                    style={{ 
                      cursor: isPaintingAllowed ? 'none' : 'default',
                      touchAction: 'none',
                      imageRendering: 'pixelated',
                      width: '100%',
                      height: '100%',
                      display: 'block'
                    }}
                  />
                  <div 
                    ref={cursorRef}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      borderRadius: '50%',
                      backgroundColor: BRUSH_META[activeBrush].color,
                      opacity: 0,
                      pointerEvents: 'none',
                      zIndex: 10,
                      boxShadow: '0 0 0 1px rgba(255,255,255,0.8), 0 0 0 2px rgba(0,0,0,0.5)',
                      willChange: 'transform',
                      display: isPaintingAllowed ? 'block' : 'none'
                    }}
                  />
                </div>
                {mapType !== 'custom' && (
                  <button 
                    className="reroll-fab"
                    onClick={handleReRoll}
                    disabled={isGenerating}
                    title="Re-roll Map Seed"
                  >
                    <Dices size={24} strokeWidth={2.5} />
                  </button>
                )}
              </div>
            </div>
            
            {/* Game Tools Bar - Active for all maps now! */}
            <div className="world-setup-tools">
              <div className="brush-group">
                {(Object.entries(BRUSH_META) as [TerrainType, typeof BRUSH_META[TerrainType]][]).map(([type, { label, color, Icon }]) => (
                  <button
                    key={type}
                    type="button"
                    className={`setup-tool-btn ${activeBrush === type ? 'active' : ''}`}
                    onClick={() => setActiveBrush(type)}
                    aria-pressed={activeBrush === type}
                    style={{ '--terrain-color': color } as CSSProperties}
                  >
                    <span className="setup-tool-icon"><Icon size={18} /></span>
                    {label}
                  </button>
                ))}
              </div>
              
              <div className="brush-size-group">
                <div className="brush-size-label">
                  Brush Size
                  <span className="brush-size-value">{brushSize}</span>
                </div>
                <input 
                  type="range" 
                  className="brush-slider" 
                  min="1" max="15" 
                  value={brushSize}
                  aria-label="Brush size"
                  onChange={(e) => setBrushSize(parseInt(e.target.value))}
                />
              </div>
            </div>
          </div>

          {/* Right Panel: Controls */}
          <div className="world-setup-controls">
            <div className="world-setup-title">
              <h2>World Setup</h2>
              <p className="world-setup-subtitle">Pick a size and terrain - or paint your own - then start</p>
            </div>
            
            <div className="world-setup-scroll">
              
              <div>
                <label className="section-label" htmlFor="ecosystem-name-input">Ecosystem Name</label>
                <input 
                  id="ecosystem-name-input"
                  type="text" 
                  className="map-name-input"
                  value={mapName}
                  onChange={(e) => setMapName(e.target.value)}
                  placeholder="My Ecosystem"
                  maxLength={30}
                />
                {!mapName.trim() && (
                  <p className="field-hint">Leave it blank and we&apos;ll call it &quot;My Ecosystem&quot;.</p>
                )}
              </div>

              <div>
                <div className="section-label">1. Select Scale</div>
                <div className="scale-toggle-container">
                  <button className={`scale-tab ${multiplier === 1 ? 'active' : ''}`} onClick={() => handleScaleSelect(1)}>Small</button>
                  <button className={`scale-tab ${multiplier === 2 ? 'active' : ''}`} onClick={() => handleScaleSelect(2)}>Standard</button>
                  <button className={`scale-tab ${multiplier === 3 ? 'active' : ''}`} onClick={() => handleScaleSelect(3)}>Large</button>
                  <button className={`scale-tab ${multiplier === 4 ? 'active' : ''}`} onClick={() => handleScaleSelect(4)}>Continental</button>
                </div>
                <div className="size-context-box">
                  {multiplier === 1 && <><span>Max 250 Creatures.</span> A balanced environment. Good for focused observation.</>}
                  {multiplier === 2 && <><span>Max 1000 Creatures.</span> A massive continent. Perfect for diverse evolution.</>}
                  {multiplier === 3 && <><span>Max 2250 Creatures.</span> An entire world. Warning: High-end systems only!</>}
                  {multiplier === 4 && <><span>Max 2250 Creatures.</span> Four times the room of Large - space for many separate factions. Warning: High-end systems only!</>}
                </div>
              </div>

              <div>
                <div className="section-label">2. Select Terrain</div>
                <div className="map-type-list">
                  
                  <button className={`map-type-btn ${mapType === 'custom' ? 'active' : ''}`} onClick={() => handleTypeSelect('custom')}>
                    <div className="icon-circle icon-custom"><Eraser size={24} /></div>
                    <div>
                      <div className="btn-title">Blank Canvas</div>
                      <div className="btn-subtitle">Start from scratch on an empty plain</div>
                    </div>
                    {mapType === 'custom' && <Check className="check-icon" size={28} strokeWidth={3} />}
                  </button>

                  <button className={`map-type-btn ${mapType === 'great-lakes' ? 'active' : ''}`} onClick={() => handleTypeSelect('great-lakes')}>
                    <div className="icon-circle icon-lakes"><Droplets size={24} /></div>
                    <div>
                      <div className="btn-title">Great Lakes</div>
                      <div className="btn-subtitle">Large lakes surrounded by interconnected land</div>
                    </div>
                    {mapType === 'great-lakes' && <Check className="check-icon" size={28} strokeWidth={3} />}
                  </button>

                  <button className={`map-type-btn ${mapType === 'archipelago' ? 'active' : ''}`} onClick={() => handleTypeSelect('archipelago')}>
                    <div className="icon-circle icon-archipelago"><Map size={24} /></div>
                    <div>
                      <div className="btn-title">Archipelago</div>
                      <div className="btn-subtitle">Scattered islands surrounded by water</div>
                    </div>
                    {mapType === 'archipelago' && <Check className="check-icon" size={28} strokeWidth={3} />}
                  </button>

                  <button className={`map-type-btn ${mapType === 'pangaea' ? 'active' : ''}`} onClick={() => handleTypeSelect('pangaea')}>
                    <div className="icon-circle icon-pangaea"><Globe2 size={24} /></div>
                    <div>
                      <div className="btn-title">Pangaea</div>
                      <div className="btn-subtitle">One massive, continuous grassy landmass</div>
                    </div>
                    {mapType === 'pangaea' && <Check className="check-icon" size={28} strokeWidth={3} />}
                  </button>
                  
                  <button className={`map-type-btn ${mapType === 'chaos' ? 'active' : ''}`} onClick={() => handleTypeSelect('chaos')}>
                    <div className="icon-circle icon-chaos"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20"/><path d="M2 12h20"/><path d="m4.9 4.9 14.2 14.2"/><path d="m4.9 19.1 14.2-14.2"/></svg></div>
                    <div>
                      <div className="btn-title">Chaos</div>
                      <div className="btn-subtitle">Scattered terrain of all types</div>
                    </div>
                    {mapType === 'chaos' && <Check className="check-icon" size={28} strokeWidth={3} />}
                  </button>

                </div>
              </div>

            </div>
            
            

            <div className="world-setup-summary" aria-live="polite">
              <span>Size: {multiplier === 1 ? 'Small' : multiplier === 2 ? 'Standard' : 'Large'}</span>
              <span>
                Terrain: {mapType === 'custom' ? 'Blank Canvas'
                  : mapType === 'great-lakes' ? 'Great Lakes'
                    : mapType.charAt(0).toUpperCase() + mapType.slice(1)}
              </span>
              <span>{Math.ceil(worldDims.w / TERRAIN_CELL_SIZE)} × {Math.ceil(worldDims.h / TERRAIN_CELL_SIZE)} cells</span>
            </div>

            <button 
              className="start-simulation-btn" 
              onClick={handleStart}
              disabled={isGenerating}
            >
              {isGenerating ? (
                <><Loader2 size={20} className="lucide-spin" /> Building your world...</>
              ) : 'Start Simulation'}
            </button>
            {isGenerating && (
              <p className="start-hint" role="status">
                Generating the terrain first - large maps take a moment.
              </p>
            )}
          </div>
        </div>
      </div>
      
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </>
  );
}


