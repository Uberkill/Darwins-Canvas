import { useRef, useState, useCallback } from 'react';
import type { Decal } from '../types';

const MAX_UNDO_STEPS = 10;

export interface UndoSnapshot {
  /**
   * PNG data URL of the canvas at snapshot time.
   * A live 1024x1024 canvas costs ~4 MB of bitmap memory; 10 of them pinned
   * ~40 MB on mobile. A PNG of a doodle is orders of magnitude smaller and is
   * decoded back into an image only when the user actually undoes.
   */
  imageData: string;
  decals: Decal[];
}

function decodeImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode undo snapshot'));
    img.src = src;
  });
}

export function useCanvasHistory() {
  const undoStack = useRef<UndoSnapshot[]>([]);
  const [canUndo, setCanUndo] = useState(false);

  const saveSnapshot = useCallback((canvas: HTMLCanvasElement, currentDecals: Decal[]) => {
    undoStack.current.push({
      imageData: canvas.toDataURL('image/png'),
      decals: [...currentDecals],
    });
    if (undoStack.current.length > MAX_UNDO_STEPS) {
      undoStack.current.shift();
    }
    setCanUndo(true);
  }, []);

  const undo = useCallback(async (
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D,
    setDecals: (decals: Decal[]) => void
  ): Promise<UndoSnapshot | null> => {
    const snapshot = undoStack.current.pop();
    if (!snapshot) return null;

    const img = await decodeImage(snapshot.imageData);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    setDecals(snapshot.decals);

    setCanUndo(undoStack.current.length > 0);

    return snapshot;
  }, []);

  const clearHistory = useCallback(() => {
    undoStack.current = [];
    setCanUndo(false);
  }, []);

  return { saveSnapshot, undo, canUndo, clearHistory };
}
