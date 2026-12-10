import { useRef, useState, useCallback } from 'react';
import type { Decal } from '../types';

const MAX_UNDO_STEPS = 10;

export interface UndoSnapshot {
  /**
   * PNG of the canvas at snapshot time, encoded asynchronously.
   *
   * `toBlob` captures the canvas synchronously but encodes off the input path,
   * so starting a stroke no longer blocks on a 1024² PNG encode. The promise
   * is awaited only if the user actually undoes.
   *
   * A PNG (not ImageData) keeps memory small: a live 1024x1024 buffer is ~4 MB,
   * ten of them pinned ~40 MB on mobile.
   */
  image: Promise<Blob | null>;
  decals: Decal[];
}

function decodeBlob(blob: Blob): Promise<CanvasImageSource> {
  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(blob);
  }
  // Fallback for browsers without createImageBitmap.
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Failed to decode undo snapshot')); };
    img.src = url;
  });
}

export function useCanvasHistory() {
  const undoStack = useRef<UndoSnapshot[]>([]);
  const [canUndo, setCanUndo] = useState(false);

  const saveSnapshot = useCallback((canvas: HTMLCanvasElement, currentDecals: Decal[]) => {
    const image = new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
    undoStack.current.push({ image, decals: [...currentDecals] });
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

    const blob = await snapshot.image;
    if (!blob) {
      setCanUndo(undoStack.current.length > 0);
      return null;
    }

    const source = await decodeBlob(blob);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0);
    if ('close' in source && typeof source.close === 'function') source.close();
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
