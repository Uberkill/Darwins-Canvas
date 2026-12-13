import React, { useEffect, useState } from 'react';
import { worldRef } from '../engine/worldRef';
import { getAncestry, getDynasty, getLivingDescendants, renameCreature } from '../engine/lineage';
import { creatureRole, SKILL_NAMES } from '../engine/skills';
import type { Creature } from '../types';
import { Check, Pencil, Target, X } from 'lucide-react';
import './CreatureInspector.css';
import { useUIStore } from '../store/useUIStore';
import { useTrackingStore, maxTrackedFor } from '../features/tracking/useTrackingStore';
import { useRewardsStore } from '../features/rewards/useRewardsStore';
import { getClan } from '../engine/clans';
import { STRUCTURE_DEFS } from '../engine/settlements';
import { audio } from '../engine/audioEngine';
import { MoodIcon } from './MoodIcon';
import { LineageTreeModal } from './LineageTreeModal';

export const CreatureInspector: React.FC = () => {
  const selectedCreatureId = useUIStore((s) => s.selectedCreatureId);
  const setSelectedCreatureId = useUIStore((s) => s.setSelectedCreatureId);
  const [creature, setCreature] = useState<Creature | null>(null);
  const [showTree, setShowTree] = useState(false);
  const [previewBroken, setPreviewBroken] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState('');

  // A creature with no (or an unloadable) drawing gets a placeholder instead
  // of the browser's broken-image icon plus alt text.
  useEffect(() => {
    setPreviewBroken(false);
  }, [creature?.id]);
  
  // Targeted selectors to prevent 60fps re-renders
  const unlocks = useRewardsStore((s) => s.unlocks);
  const maxTracked = maxTrackedFor(unlocks);
  const isTrackingFull = useTrackingStore((s) => s.trackedIds.size >= maxTracked);
  const isTracked = useTrackingStore((s) => s.trackedIds.has(selectedCreatureId || ''));
  const tagCreature = useTrackingStore((s) => s.tagCreature);

  useEffect(() => {
    if (!selectedCreatureId) {
      setCreature(null);
      return;
    }

    let active = true;
    // Poll at ~7 Hz: the panel only shows slow-changing vitals, and re-rendering
    // it (plus the ancestry/descendant walks) at 60 fps was pure waste.
    const poll = () => {
      if (!active) return;
      const found = worldRef.current.creatures.find(c => c.id === selectedCreatureId);
      if (found) {
        setCreature({ ...found });
      } else {
        setCreature(null);
        setSelectedCreatureId(null);
      }
    };
    poll();
    const interval = setInterval(poll, 150);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [selectedCreatureId, setSelectedCreatureId]);

  // Lineage is cheap to walk at panel scale (registry capped at 500).
  const ancestry = getAncestry(worldRef.current.lineage, creature?.id ?? '', 6);
  const descendants = getLivingDescendants(worldRef.current.lineage, worldRef.current.creatures, creature?.id ?? '');

  if (!creature) return null;

  const clan = getClan(worldRef.current, creature.clanId);
  const clanMembers = clan ? worldRef.current.creatures.filter((c) => c.clanId === clan.id).length : 0;
  const dynasty = getDynasty(worldRef.current.lineage, creature.id);
  const role = creatureRole(creature);

  const order = worldRef.current.scratchpad.workOrders?.get(creature.id);
  const jobSite = order ? worldRef.current.structures?.find((entry) => entry.id === order.structureId) : undefined;
  const job = order
    ? `${order.phase === 'BUILD' ? 'Building' : order.phase === 'HAUL' ? 'Hauling' : 'Gathering'} ${order.resource === 'WOOD' ? 'wood' : 'stone'}${jobSite ? ` - ${STRUCTURE_DEFS[jobSite.type].name}` : ''}`
    : undefined;

  const commitRename = () => {
    const trimmed = nameDraft.trim();
    if (trimmed && trimmed !== creature.name) {
      renameCreature(worldRef.current, creature.id, trimmed);
      setCreature({ ...creature, name: trimmed });
      audio.playUIPop();
    }
    setRenaming(false);
  };

  const lifespanPct = Math.min(100, Math.max(0, Math.round((creature.age / creature.maxAge) * 100)));
  const healthPct = Math.min(100, Math.max(0, Math.round((creature.health / creature.maxHealth) * 100)));
  const staminaPct = Math.min(100, Math.max(0, Math.round((creature.stamina / creature.maxStamina) * 100)));

  // Calculate XP progress to next level using the exact formulas from LifeSystem.ts
  let currentXp = 0;
  let xpNeeded = 1;
  let xpLabel = 'XP';
  
  const currentLvl = creature.level;
  const baseScore = Math.pow(currentLvl - 1, 2);
  const targetScore = Math.pow(currentLvl, 2);
  
  if (creature.diet === 'HERBIVORE') {
    const score = creature.foodEaten / 5;
    currentXp = Math.floor(score - baseScore);
    xpNeeded = targetScore - baseScore;
    xpLabel = 'Food (Scaled)';
  } else if (creature.diet === 'CARNIVORE') {
    const score = creature.kills * 2;
    currentXp = score - baseScore;
    xpNeeded = targetScore - baseScore;
    xpLabel = 'Kills';
  } else {
    const score = (creature.kills * 2) + (creature.foodEaten / 10);
    currentXp = Math.floor(score - baseScore);
    xpNeeded = targetScore - baseScore;
    xpLabel = 'Omni-XP';
  }

  // Prevent divide by zero edge cases
  xpNeeded = Math.max(1, xpNeeded);
  currentXp = Math.max(0, currentXp);
  const xpPercent = Math.min(100, (currentXp / xpNeeded) * 100);

  return (
    <div className="inspector-panel">
      
      {/* Header */}
      <div className="inspector-header">
        <div>
          <h2 className="inspector-title">
            {renaming ? (
              <span className="inspector-rename">
                <input
                  className="inspector-rename-input"
                  aria-label="Creature name"
                  value={nameDraft}
                  maxLength={24}
                  autoFocus
                  onChange={(event) => setNameDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') commitRename();
                    else if (event.key === 'Escape') setRenaming(false);
                  }}
                />
                <button className="inspector-rename-save" aria-label="Save name" onClick={commitRename}>
                  <Check size={16} strokeWidth={3} />
                </button>
              </span>
            ) : (
              <>
                {creature.name}
                <button
                  className="inspector-rename-btn"
                  aria-label="Rename creature"
                  onClick={() => { setNameDraft(creature.name); setRenaming(true); }}
                >
                  <Pencil size={14} strokeWidth={3} />
                </button>
              </>
            )}
            {creature.generation > 1 && (
              <span className="inspector-gen-badge">
                Gen {creature.generation}
              </span>
            )}
            {creature.kills > 0 && (
              <span className="inspector-veteran-badge">
                Veteran
              </span>
            )}
            {creature.level >= 5 && (
              <span className="inspector-boss-badge">
                BOSS
              </span>
            )}
          </h2>
          <p className="inspector-subtitle">
            {creature.diet} • {creature.movement} • Level {creature.level}
          </p>
          {dynasty && <span className="inspector-house">{dynasty}</span>}
          {role && <span className="inspector-role">{SKILL_NAMES[role.skill]} Lv {role.level}</span>}
          <div className="inspector-xp-bar">
             <div className="inspector-xp-fill" style={{ width: `${xpPercent}%` }} />
             <span className="inspector-xp-text">
               {currentXp} / {xpNeeded} {xpLabel}
             </span>
          </div>
        </div>
        <button 
          onClick={() => setSelectedCreatureId(null)}
          className="inspector-close"
          aria-label="Close creature inspector"
        >
          <X size={20} strokeWidth={3} />
        </button>
      </div>

      {/* Image Preview */}
      <div className="inspector-preview">
        {previewBroken || !creature.drawingData ? (
          <div className="inspector-preview-fallback" aria-hidden="true">
            {creature.name.charAt(0).toUpperCase()}
          </div>
        ) : (
          <img
            src={creature.drawingData}
            alt=""
            onError={() => setPreviewBroken(true)}
            style={{
              filter: `${lifespanPct >= 80 ? 'contrast(0.7) brightness(1.2)' : 'none'} hue-rotate(${creature.hueShift || 0}deg)`,
              transform: `scale(${Math.min(1.5, Math.max(0.5, creature.currentScale))})`
            }}
          />
        )}
        <div className="inspector-mood-icon">
          <MoodIcon mood={creature.mood} size={24} />
        </div>
      </div>
      
      <button 
        className="inspector-save-btn" 
        onClick={() => {
          tagCreature(creature.id);
          audio.playUIPop();
        }}
        disabled={isTracked || (!isTracked && isTrackingFull)}
        style={{
          background: isTracked ? 'var(--color-primary)' : (!isTracked && isTrackingFull) ? '#ccc' : 'var(--color-blue)',
          borderColor: (!isTracked && isTrackingFull) ? '#999' : 'var(--color-text)',
        }}
      >
        <Target size={24} strokeWidth={3} style={{ marginRight: '8px' }} />
        {isTracked ? 'Tracking Active ✓' : isTrackingFull ? 'Research Capacity Full!' : 'Tag for Research'}
      </button>

      {/* Inner Thoughts */}
      <div className="inspector-intent">
        "{creature.intent}"
      </div>

      {job && (
        <div className="inspector-job">
          <span className="inspector-job-label">Job</span>
          <span className="inspector-job-text">{job}</span>
        </div>
      )}

      {/* Clan */}
      {clan && (
        <div className="inspector-clan">
          <span className="inspector-clan-dot" style={{ background: clan.color }} />
          <span className="inspector-clan-name">{clan.name}</span>
          <span className="inspector-clan-members">
            {clanMembers} member{clanMembers === 1 ? '' : 's'}
          </span>
        </div>
      )}

      {/* Lineage */}
      {(ancestry.length > 0 || descendants.length > 0) && (
        <div className="inspector-lineage">
          <h3 className="inspector-lineage-title">Lineage</h3>
          {ancestry.length > 0 && (
            <div className="inspector-lineage-list">
              {ancestry.map((node) => (
                <div key={node.id} className="inspector-lineage-row">
                  <span className="inspector-lineage-name">{node.name}</span>
                  <span className="inspector-lineage-meta">
                    Gen {node.generation} - {node.diet.toLowerCase()}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div className="inspector-lineage-descendants">
            {descendants.length > 0
              ? `${descendants.length} living descendant${descendants.length === 1 ? '' : 's'}`
              : 'No living descendants'}
          </div>
          <button className="inspector-lineage-open" onClick={() => setShowTree(true)}>
            View full family tree
          </button>
        </div>
      )}

      {/* Stats */}
      <div className="inspector-stats">
        {/* State */}
        <div className="inspector-status">
          <span className="inspector-status-label">Status</span>
          <span className="inspector-status-value">{creature.behavior} ({creature.state})</span>
        </div>
        
        {/* Kills */}
        <div className="inspector-status">
          <span className="inspector-status-label">Kills</span>
          <span className="inspector-status-value">{creature.kills}</span>
        </div>

        {/* Age */}
        <div className="inspector-bar-group">
          <div className="inspector-bar-header">
            <span className="inspector-bar-label">Lifespan ({lifespanPct}%)</span>
            <span className="inspector-bar-text">{Math.round(creature.age)}s / {Math.round(creature.maxAge)}s</span>
          </div>
          <div className="inspector-bar-bg">
            <div 
              className="inspector-bar-fill lifespan" 
              style={{ width: `${lifespanPct}%` }}
            />
          </div>
        </div>

        {/* Health */}
        <div className="inspector-bar-group">
          <div className="inspector-bar-header">
            <span className="inspector-bar-label">Health</span>
            <span className="inspector-bar-text">{Math.round(creature.health)} / {Math.round(creature.maxHealth)}</span>
          </div>
          <div className="inspector-bar-bg">
            <div 
              className="inspector-bar-fill health" 
              style={{ width: `${healthPct}%` }}
            />
          </div>
        </div>

        {/* Stamina */}
        <div className="inspector-bar-group">
          <div className="inspector-bar-header">
            <span className="inspector-bar-label">Stamina</span>
            <span className="inspector-bar-text">{Math.round(creature.stamina)} / {Math.round(creature.maxStamina)}</span>
          </div>
          <div className="inspector-bar-bg">
            <div 
              className="inspector-bar-fill stamina" 
              style={{ width: `${staminaPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Genetics */}
      {creature.baseStats && (
        <div className="inspector-genetics">
          <h3 className="inspector-genetics-title">Genetics (Deviations from Base)</h3>
          <div className="inspector-genetics-grid">
            {Object.entries({
              Speed: { cur: creature.speed, base: creature.baseStats.speed },
              Sight: { cur: creature.sightRadius, base: creature.baseStats.sightRadius },
              Health: { cur: creature.maxHealth, base: creature.baseStats.maxHealth },
              Scale: { cur: creature.renderScale, base: creature.baseStats.renderScale },
              Drain: { cur: creature.hungerDrainRate, base: creature.baseDrainRate },
              Bravery: { cur: creature.bravery, base: 0.5 }
            }).map(([label, { cur, base }]) => {
              const diff = ((cur / base) - 1) * 100;
              const isPositive = diff > 0.5;
              const isNegative = diff < -0.5;
              let color = '#ccc';
              if (label === 'Drain') {
                if (isPositive) color = '#e74c3c'; // high drain is bad
                if (isNegative) color = '#2ecc71';
              } else {
                if (isPositive) color = '#2ecc71'; // high stats are good
                if (isNegative) color = '#e74c3c';
              }

              return (
                <div key={label} className="genetics-stat">
                  <span className="genetics-label">{label}</span>
                  <span className="genetics-value" style={{ color }}>
                    {cur.toFixed(label === 'Scale' || label === 'Drain' || label === 'Bravery' ? 2 : 0)} 
                    {Math.abs(diff) > 0.5 && ` (${diff > 0 ? '+' : ''}${diff.toFixed(1)}%)`}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {showTree && (
        <LineageTreeModal focusId={creature.id} onClose={() => setShowTree(false)} />
      )}

    </div>
  );
};
