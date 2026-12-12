import { describe, it, expect, beforeEach } from 'vitest';
import { useTrackingStore, MAX_TRACKED } from './useTrackingStore';
import { useRewardsStore } from '../rewards/useRewardsStore';

describe('useTrackingStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useRewardsStore.setState({ unlocks: [] });
    // Reset the store before each test
    useTrackingStore.setState({
      trackedIds: new Set<string>(),
      unreadReports: 0
    });
  });

  it('allows tagging creatures up to MAX_TRACKED', () => {
    const store = useTrackingStore.getState();
    
    // Tag 3 creatures
    store.tagCreature('c1');
    store.tagCreature('c2');
    store.tagCreature('c3');
    
    expect(useTrackingStore.getState().trackedIds.size).toBe(3);
    expect(useTrackingStore.getState().trackedIds.has('c1')).toBe(true);
    expect(useTrackingStore.getState().trackedIds.has('c3')).toBe(true);
  });

  it('prevents tagging beyond MAX_TRACKED', () => {
    const store = useTrackingStore.getState();
    
    // Tag 3 creatures
    store.tagCreature('c1');
    store.tagCreature('c2');
    store.tagCreature('c3');
    
    // Attempt to tag 4th
    store.tagCreature('c4');
    
    expect(useTrackingStore.getState().trackedIds.size).toBe(MAX_TRACKED);
    expect(useTrackingStore.getState().trackedIds.has('c4')).toBe(false);
  });

  it('allows one extra pin when Field Notebook is researched', () => {
    useRewardsStore.setState({ unlocks: ['research:field-notebook'] });
    const store = useTrackingStore.getState();

    store.tagCreature('c1');
    store.tagCreature('c2');
    store.tagCreature('c3');
    store.tagCreature('c4');

    expect(useTrackingStore.getState().trackedIds.size).toBe(MAX_TRACKED + 1);
  });

  it('allows untracking creatures and freeing capacity', () => {
    const store = useTrackingStore.getState();
    
    store.tagCreature('c1');
    store.tagCreature('c2');
    store.tagCreature('c3');
    
    // Untrack one
    useTrackingStore.getState().untrackCreature('c2');
    expect(useTrackingStore.getState().trackedIds.size).toBe(2);
    expect(useTrackingStore.getState().trackedIds.has('c2')).toBe(false);
    
    // Can now tag a new one
    useTrackingStore.getState().tagCreature('c4');
    expect(useTrackingStore.getState().trackedIds.size).toBe(3);
    expect(useTrackingStore.getState().trackedIds.has('c4')).toBe(true);
  });

  it('restores tracked creatures that still exist after a reload', () => {
    localStorage.setItem('darwins-canvas-tracking', JSON.stringify({
      trackedIds: ['alive', 'gone'],
      unreadReports: 2,
    }));

    useTrackingStore.getState().restoreForWorld(new Set(['alive', 'other']));

    expect([...useTrackingStore.getState().trackedIds]).toEqual(['alive']);
    expect(useTrackingStore.getState().unreadReports).toBe(2);
    // The stale id is pruned from storage too, so it cannot fill a slot later.
    expect(JSON.parse(localStorage.getItem('darwins-canvas-tracking')!).trackedIds).toEqual(['alive']);
  });

  it('persists tags and untags', () => {
    useTrackingStore.getState().tagCreature('a');
    expect(JSON.parse(localStorage.getItem('darwins-canvas-tracking')!).trackedIds).toEqual(['a']);

    useTrackingStore.getState().untrackCreature('a');
    expect(JSON.parse(localStorage.getItem('darwins-canvas-tracking')!).trackedIds).toEqual([]);
  });

  it('ignores corrupt persisted tracking data', () => {
    localStorage.setItem('darwins-canvas-tracking', '{not json');

    useTrackingStore.getState().restoreForWorld(new Set());

    expect(useTrackingStore.getState().trackedIds.size).toBe(0);
    expect(useTrackingStore.getState().unreadReports).toBe(0);
  });

  it('sanitizes persisted tracking fields', () => {
    localStorage.setItem('darwins-canvas-tracking', JSON.stringify({ trackedIds: ['a', 5], unreadReports: -3 }));

    useTrackingStore.getState().restoreForWorld(new Set(['a']));

    expect([...useTrackingStore.getState().trackedIds]).toEqual(['a']);
    expect(useTrackingStore.getState().unreadReports).toBe(0);
  });

  it('increments and clears unread reports persistently', () => {
    useTrackingStore.getState().tagCreature('a');

    useTrackingStore.getState().incrementUnread();
    useTrackingStore.getState().incrementUnread();
    expect(useTrackingStore.getState().unreadReports).toBe(2);
    expect(JSON.parse(localStorage.getItem('darwins-canvas-tracking')!).unreadReports).toBe(2);

    useTrackingStore.getState().clearUnread();
    expect(useTrackingStore.getState().unreadReports).toBe(0);
    expect(JSON.parse(localStorage.getItem('darwins-canvas-tracking')!).unreadReports).toBe(0);
  });
});
