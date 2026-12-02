// Starfall Salvage — tuning constants. One job: every number the game
// balances on, in one place, so difficulty and feel can be tuned here.
export const CONFIG = {
  width: 960,
  height: 600,
  groundY: 556,
  skiffY: 512,
  skiffWidth: 92,
  skiffHeight: 26,
  skiffSpeed: 520, // px per second, keyboard
  maxHull: 3,
  comboWindow: 5, // max multiplier
  comboBreakOnMiss: true,
  waveQuota: 26, // spawned items that resolve before the wave ends
  baseFallSpeed: 150,
  fallSpeedPerWave: 24,
  baseSpawnInterval: 1.0,
  spawnIntervalPerWave: 0.055,
  minSpawnInterval: 0.5,
  stormEveryWave: 5, // every 5th wave is a comet storm (burst spawns)
  scores: {
    shard: 10,
    nova: 50,
    scrapPenalty: 0,
  },
  // Spawn weights per item kind, before wave scaling.
  weights: { shard: 62, nova: 8, scrap: 22, magnet: 4, shield: 4 },
  powerupSeconds: 8,
  magnetWidthBonus: 56,
  title: 'STARFALL SALVAGE',
  subtitle: 'catch the falling star-shards · dodge the scrap · ride the combo',
};

// Colours for every drawn thing, so the palette stays consistent.
export const PALETTE = {
  bgTop: '#0a1030',
  bgBottom: '#05081a',
  ground: '#131c3f',
  groundLine: '#2c3f7a',
  skiff: '#37e0ff',
  skiffDark: '#0e7ea6',
  net: '#9ff3ff',
  shard: '#54e8ff',
  shardCore: '#e8fbff',
  nova: '#ffd23f',
  novaCore: '#fff6c9',
  scrap: '#ff5a6e',
  scrapDark: '#a11e33',
  magnet: '#7dff8a',
  shield: '#7aa8ff',
  text: '#f2f6ff',
  dimText: '#9fb0d8',
  gold: '#ffd23f',
  danger: '#ff5a6e',
  heart: '#ff5a7a',
  heartEmpty: '#3a466e',
};
