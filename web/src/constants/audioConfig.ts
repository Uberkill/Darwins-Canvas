export const AUDIO_ASSETS = {
  // Background Music (OGG recommended for seamless looping)
  // Drop your files in public/audio/music/ and update these paths.
  bgm: {
    dayTheme: 'audio/music/daybugmusic.ogg',
    nightTheme: 'audio/music/bluehuddle.ogg'
  },
  
  // Sound Effects. `null` means no recorded file ships; the engine falls back
  // to procedural synthesis for that key (the PWA only caches what exists).
  sfx: {
    uiClick: null,
    levelUp: null,
    creatureEat: null,
    creatureHurt: null,
    creatureAttack: null,
    creatureSleep: null,
    godSmite: 'audio/sfx/smite.mp3',
    godFeed: 'audio/sfx/feed.mp3',
    godLure: null,
    godHeal: null,
    godClone: null,
  } as Record<string, string | null>
}
