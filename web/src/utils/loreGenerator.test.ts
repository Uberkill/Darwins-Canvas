import { describe, it, expect } from 'vitest';
import { generateLore, generateEpitaph } from './loreGenerator';

describe('loreGenerator', () => {
  it('generates correct lore for a veteran carnivore pacer', () => {
    const profile = generateLore({
      diet: 'CARNIVORE',
      movement: 'PACER',
      kills: 10,
      age: 250
    });
    expect(profile.fieldNotes).toContain('dominated the terrarium');
    expect(profile.fieldNotes).toContain('sprints across the landscape');
    expect(profile.fieldNotes).toContain('veteran');
  });

  it('handles negative age or missing data gracefully', () => {
    const profile = generateLore({
      diet: 'CARNIVORE',
      age: -5
    });
    expect(profile.fieldNotes).toContain('tragically perished');
  });

  it('writes an epitaph from lifetime stats', () => {
    expect(generateEpitaph({ kills: 12 })).toContain('terror of the terrarium');
    expect(generateEpitaph({ kills: 4 })).toContain('seasoned hunter');
    expect(generateEpitaph({ foodEaten: 25 })).toContain('25 meals');
    expect(generateEpitaph({ age: 250 })).toContain('250 seconds');
    expect(generateEpitaph({ level: 6, age: 10 })).toContain('level 6');
    expect(generateEpitaph({ age: 5 })).toContain('too soon');
  });
});
