import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Trash2, Download, Share2 } from 'lucide-react';
import { useCollectionStore } from './useCollectionStore';
import { getCollectionBlob, MAX_COLLECTION_ENTRIES, saveToCollection } from './collectionDB';
import type { CollectionBlob, CollectionMeta } from './collectionDB';
import { CATALOG_SORTS, filterCatalog, sortCatalog } from './catalogFilter';
import type { CatalogSort } from './catalogFilter';
import { useEngineStore } from '../../store/useEngineStore';
import { useUIStore } from '../../store/useUIStore';
import { audio } from '../../engine/audioEngine';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import './CollectionModal.css';

// Components
import { EmptyState } from './components/EmptyState';
import { CollectionList } from './components/CollectionList';
import { TradingCard } from './components/TradingCard';
import { CreatureStatsBadges } from './components/CreatureStatsBadges';
import { CreatureLoreCard } from './components/CreatureLoreCard';
import { Confetti } from './components/Confetti';
import { TrophyShelf } from '../milestones/TrophyShelf';
import { CollectionSetsStrip } from './CollectionSetsStrip';
import { SpeciesGrid } from './components/SpeciesGrid';
import { HallOfFameGrid } from '../hallOfFame/HallOfFameGrid';
import { drawCreatureCard } from '../../utils/creatureCard';
import { canvasToBlob, shareOrDownloadPostcard } from '../../utils/postcard';
import { decodeCreatureCode, encodeCreatureCode } from '../../utils/creatureCode';

function formatMegabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const CollectionModal: React.FC = () => {
  const { isOpen, metadata, selectedId, storage, isFull, closeCollection, selectCreature, removeCreature } = useCollectionStore();
  const requestConfirm = useUIStore(s => s.requestConfirm);
  const [blob, setBlob] = useState<CollectionBlob | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [view, setView] = useState<'creatures' | 'species' | 'legends'>('creatures');
  const [showCode, setShowCode] = useState(false);
  const [creatureCode, setCreatureCode] = useState('');
  const [importCode, setImportCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<CatalogSort>('catalog');
  const containerRef = useRef<HTMLDivElement>(null);
  const heroImageRef = useRef<HTMLImageElement>(null);
  useFocusTrap(containerRef, isOpen);

  useEffect(() => {
    if (selectedId) {
      let isMounted = true;
      getCollectionBlob(selectedId)
        .then((b: CollectionBlob | null) => { if (isMounted) setBlob(b); })
        .catch((err) => {
          console.error('Failed to load creature blob', err);
          if (isMounted) setBlob(null);
        });
      return () => { isMounted = false; };
    } else {
      setBlob(null);
    }
  }, [selectedId]);

  useEscapeKey(isOpen, closeCollection);

  const visibleMetadata = useMemo(
    () => sortCatalog(filterCatalog(metadata, search), sort),
    [metadata, search, sort],
  );

  if (!isOpen) return null;

  const selectedMeta = metadata.find((m: CollectionMeta) => m.id === selectedId);

  const handleSpawn = () => {
    if (!selectedMeta || !blob) return;
    
    useEngineStore.getState().queueCreature({
      name: selectedMeta.name,
      diet: selectedMeta.diet,
      movement: selectedMeta.movement,
      size: selectedMeta.size,
      drawingData: blob.drawingData,
      decals: blob.decals,
      bakedSprites: blob.bakedSprites
    });

    audio.playUIPop();
    setShowConfetti(true);
    
    setTimeout(() => {
      setShowConfetti(false);
      closeCollection();
    }, 1500);
  };

  const handleShareCard = async () => {
    if (!selectedMeta || !heroImageRef.current) return;
    const canvas = drawCreatureCard(heroImageRef.current, {
      name: selectedMeta.name,
      diet: selectedMeta.diet,
      movement: selectedMeta.movement,
      size: selectedMeta.size,
      kills: selectedMeta.kills ?? 0,
      foodEaten: selectedMeta.foodEaten ?? 0,
      age: selectedMeta.ageAtSave ?? 0,
      insight: selectedMeta.loreProfile?.insightTitle,
      epitaph: selectedMeta.epitaph,
    });
    const cardBlob = await canvasToBlob(canvas);
    if (!cardBlob) return;
    await shareOrDownloadPostcard(cardBlob, 'darwins-canvas-creature.png', `${selectedMeta.name} - Darwin's Canvas`);
    audio.playUIPop();
  };

  const handleCopyCreatureCode = async () => {
    if (!selectedMeta || !blob) return;
    setCodeError(null);
    try {
      const code = await encodeCreatureCode({
        kind: 'creature',
        name: selectedMeta.name,
        diet: selectedMeta.diet,
        movement: selectedMeta.movement,
        size: selectedMeta.size,
        kills: selectedMeta.kills ?? 0,
        foodEaten: selectedMeta.foodEaten ?? 0,
        age: selectedMeta.ageAtSave ?? 0,
        drawingData: blob.drawingData,
        decals: blob.decals ?? [],
        bakedSprites: blob.bakedSprites,
        insightTitle: selectedMeta.loreProfile?.insightTitle,
        insightText: selectedMeta.loreProfile?.insightText,
      });
      setCreatureCode(code);
      try {
        await navigator.clipboard.writeText(code);
      } catch {
        // Clipboard can be denied: the code stays in the field to copy by hand.
      }
    } catch (err) {
      console.error('Creature code failed', err);
      setCodeError('Could not build a creature code.');
    }
  };

  const handleImportCreatureCode = async () => {
    if (!importCode.trim()) return;
    setCodeError(null);
    try {
      const payload = await decodeCreatureCode(importCode);
      await saveToCollection({
        name: payload.name,
        size: payload.size,
        movement: payload.movement,
        diet: payload.diet,
        kills: payload.kills,
        foodEaten: payload.foodEaten,
        age: payload.age,
        drawingData: payload.drawingData,
        decals: payload.decals,
        bakedSprites: payload.bakedSprites,
      });
      setImportCode('');
      setCreatureCode('');
      await useCollectionStore.getState().openCollection();
    } catch (err) {
      setCodeError(err instanceof Error ? err.message : 'That code could not be imported.');
    }
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!selectedId) return;
    requestConfirm('Delete this creature from your collection?', () => {
      removeCreature(selectedId)
        .then(() => audio.playUIPop())
        .catch((err) => console.error('Failed to delete creature from collection', err));
    });
  };

  return (
    <div className="collection-modal-overlay">
      <div className="collection-modal-container" ref={containerRef} role="dialog" aria-modal="true" aria-label="Darwinpedia collection">
        <div className="collection-modal-header">
        <h1 className="collection-modal-title">Darwinpedia</h1>
        <div className="collection-header-actions">
          <div className="collection-view-toggle" role="tablist" aria-label="Darwinpedia view">
            <button
              role="tab"
              aria-selected={view === 'creatures'}
              onClick={() => { audio.playUIClick(); setView('creatures'); }}
            >
              Creatures
            </button>
            <button
              role="tab"
              aria-selected={view === 'species'}
              onClick={() => { audio.playUIClick(); setView('species'); }}
            >
              Species
            </button>
            <button
              role="tab"
              aria-selected={view === 'legends'}
              onClick={() => { audio.playUIClick(); setView('legends'); }}
            >
              Hall of Fame
            </button>
          </div>
          <button className="collection-close-btn" aria-label="Close Collection" onClick={() => { audio.playUIClick(); closeCollection(); }}>
            <X size={32} strokeWidth={3} />
          </button>
        </div>
      </div>

      <div className="collection-storage-row">
        <span className={`collection-cap ${isFull ? 'full' : ''}`}>
          {metadata.length} / {MAX_COLLECTION_ENTRIES} creatures
        </span>
        {storage && storage.quota > 0 && (
          <>
            <span className="collection-storage-meter" aria-hidden="true">
              <span
                className="collection-storage-fill"
                style={{ width: `${Math.min(100, (storage.usage / storage.quota) * 100)}%` }}
              />
            </span>
            <span className="collection-storage-text">
              {formatMegabytes(storage.usage)} / {formatMegabytes(storage.quota)} used
            </span>
          </>
        )}
      </div>

      {isFull && (
        <div className="collection-full-banner" role="status">
          Darwinpedia is full - delete a creature to save new ones.
        </div>
      )}

      <div className="collection-code-section">
        <button
          className="collection-code-toggle"
          onClick={() => setShowCode((visible) => !visible)}
        >
          {showCode ? 'Hide Code' : 'Share / Import Code'}
        </button>

        {showCode && (
          <div className="collection-code-box">
            <button
              className="collection-code-btn"
              onClick={handleCopyCreatureCode}
              disabled={!selectedMeta || !blob}
            >
              Copy creature code
            </button>
            {creatureCode && (
              <textarea
                className="collection-code-text"
                readOnly
                value={creatureCode}
                aria-label="Creature share code"
                onFocus={(event) => event.target.select()}
              />
            )}
            <textarea
              className="collection-code-text"
              placeholder="Paste a creature code here"
              aria-label="Paste a creature code"
              value={importCode}
              onChange={(event) => setImportCode(event.target.value)}
            />
            <button
              className="collection-code-btn"
              onClick={handleImportCreatureCode}
              disabled={!importCode.trim()}
            >
              Import creature code
            </button>
            {codeError && <div className="collection-code-error" role="alert">{codeError}</div>}
          </div>
        )}
      </div>

      <TrophyShelf />

      <div className="collection-modal-content">
        {metadata.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            {/* Top Area (Image & Text) */}
            <div className="collection-top-area">
              {/* Left Half (Hero) */}
              <div className="collection-hero-pane">
                {selectedMeta && blob ? (
                  <>
                    <TradingCard diet={selectedMeta.diet}>
                      <img ref={heroImageRef} src={blob.bakedSprites?.IDLE || blob.drawingData} alt={selectedMeta.name} />
                    </TradingCard>
                    
                    <h2 className="collection-card-title">{selectedMeta.name}</h2>
                    
                    <div className="collection-card-actions" style={{ position: 'relative' }}>
                      <button className="collection-share-btn" onClick={handleShareCard} title="Share creature card" aria-label="Share creature card">
                        <Share2 size={28} strokeWidth={3} />
                      </button>
                      <button className="collection-delete-btn" onClick={handleRemove} title="Delete from Collection" aria-label="Delete creature from collection">
                        <Trash2 size={28} strokeWidth={3} />
                      </button>
                      <button className="collection-spawn-btn" onClick={handleSpawn} disabled={showConfetti}>
                        {showConfetti && <Confetti />}
                        <Download size={28} strokeWidth={3} style={{ marginRight: 8 }} />
                        Spawn
                      </button>
                    </div>

                  </>
                ) : (
                  <div className="collection-empty-left">
                    Select a creature from the catalog to view its details.
                  </div>
                )}
              </div>

              {/* Right Half (Details) */}
              <div className="collection-details-pane">
                {selectedMeta && blob && (
                  <>
                    <CreatureStatsBadges 
                      diet={selectedMeta.diet} 
                      movement={selectedMeta.movement} 
                      size={selectedMeta.size} 
                    />
                    
                    <CreatureLoreCard 
                      id={selectedMeta.id}
                      loreProfile={selectedMeta.loreProfile} 
                      userNotes={selectedMeta.userNotes}
                      kills={selectedMeta.kills} 
                      foodEaten={selectedMeta.foodEaten} 
                      epitaph={selectedMeta.epitaph}
                    />
                  </>
                )}
              </div>
            </div>

            {/* Bottom Area (Catalog) */}
            <div className={`collection-catalog-pane ${view === 'creatures' ? '' : 'cards-view'}`}>
              {view === 'species' ? (
                <SpeciesGrid metadata={metadata} />
              ) : view === 'legends' ? (
                <HallOfFameGrid />
              ) : (
                <>
                  <CollectionSetsStrip metadata={metadata} />
                  <div className="collection-catalog-toolbar">
                    <input
                      type="search"
                      className="collection-search-input"
                      placeholder="Search creatures"
                      aria-label="Search creatures"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                    />
                    <div className="collection-sort-pills" role="group" aria-label="Sort creatures">
                      {CATALOG_SORTS.map(({ id, label }) => (
                        <button
                          key={id}
                          type="button"
                          className={`collection-sort-pill ${sort === id ? 'active' : ''}`}
                          aria-pressed={sort === id}
                          onClick={() => { audio.playUIClick(); setSort(id); }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {visibleMetadata.length === 0 ? (
                    <div className="collection-empty-catalog">
                      No creatures match "{search.trim()}".
                    </div>
                  ) : (
                    <CollectionList
                      metadata={visibleMetadata}
                      selectedId={selectedId}
                      onSelect={selectCreature}
                    />
                  )}
                </>
              )}
            </div>
          </>
        )}
      </div>
      </div>
    </div>
  );
};
