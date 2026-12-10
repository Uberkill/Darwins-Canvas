import { useEffect } from 'react';
import { useUIStore } from '../store/useUIStore';
import { worldRef } from '../engine/worldRef';
import { CAMERA_TILT } from '../constants';
import { clampZoom } from '../utils/gestureMath';
import { isTypingTarget } from '../utils/inputGuards';

export function useCameraControls() {
  useEffect(() => {
    const isBlocked = () => {
      const s = useUIStore.getState();
      // Panning behind an open modal steals arrow keys meant for the modal.
      return s.isPanelOpen || s.isTutorialOpen || s.isPauseMenuOpen ||
        s.isOnboardingOpen || s.isStatsOpen || s.confirmDialog !== null;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || isBlocked()) return;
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
      // Deliberately no typing-target guard: if the key went down before the
      // input got focus, ignoring the key up left the camera panning forever.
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

    // Alt-tab (or clicking out of the window) never delivers the key up.
    const handleBlur = () => {
      useUIStore.getState().setKeys({ up: false, down: false, left: false, right: false });
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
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
