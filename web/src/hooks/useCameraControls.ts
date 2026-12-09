import { useEffect } from 'react';
import { useUIStore } from '../store/useUIStore';
import { worldRef } from '../engine/worldRef';
import { CAMERA_TILT } from '../constants';
import { clampZoom } from '../utils/gestureMath';
import { isTypingTarget } from '../utils/inputGuards';

export function useCameraControls() {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const { setKeys, cameraMode } = useUIStore.getState();
      
      // If we start panning with keyboard, break out of tracking
      const isPanKey = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].includes(e.key);
      if (isPanKey && cameraMode === 'TRACKING') {
        useUIStore.getState().setCameraMode('FREE');
        useUIStore.getState().setSelectedCreatureId(null);
      }

      switch (e.key) {
        case 'ArrowUp':
        case 'w':
          setKeys({ up: true });
          break;
        case 'ArrowDown':
        case 's':
          setKeys({ down: true });
          break;
        case 'ArrowLeft':
        case 'a':
          setKeys({ left: true });
          break;
        case 'ArrowRight':
        case 'd':
          setKeys({ right: true });
          break;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const { setKeys } = useUIStore.getState();
      switch (e.key) {
        case 'ArrowUp':
        case 'w':
          setKeys({ up: false });
          break;
        case 'ArrowDown':
        case 's':
          setKeys({ down: false });
          break;
        case 'ArrowLeft':
        case 'a':
          setKeys({ left: false });
          break;
        case 'ArrowRight':
        case 'd':
          setKeys({ right: false });
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const panCamera = (dx: number, dy: number, pointerCount: number) => {
    worldRef.current.camera.x -= (dx / worldRef.current.camera.zoom) / pointerCount;
    // camera.y is in visual space — dy maps directly without CAMERA_TILT compensation
    worldRef.current.camera.y -= (dy / worldRef.current.camera.zoom) / pointerCount;
    
    if (useUIStore.getState().cameraMode === 'TRACKING') {
      useUIStore.getState().setCameraMode('FREE');
      useUIStore.getState().setSelectedCreatureId(null);
    }
  };

  const clampCurrentZoom = (zoom: number): number => clampZoom(
    zoom,
    { width: window.innerWidth, height: window.innerHeight },
    { width: worldRef.current.worldWidth, height: worldRef.current.worldHeight },
    CAMERA_TILT
  );

  const zoomCamera = (deltaY: number) => {
    const newZoom = clampCurrentZoom(useUIStore.getState().targetZoom - deltaY * 0.001);
    useUIStore.getState().setTargetZoom(newZoom);
  };

  /** Multiplies the current zoom (pinch gestures). */
  const zoomByFactor = (factor: number) => {
    if (!Number.isFinite(factor) || factor <= 0) return;
    const newZoom = clampCurrentZoom(useUIStore.getState().targetZoom * factor);
    useUIStore.getState().setTargetZoom(newZoom);
  };

  return { panCamera, zoomCamera, zoomByFactor };
}
