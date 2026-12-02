// Starfall Salvage — the world: entities, spawning, waves, collisions and
// scoring. One job: the rules of the game, with no drawing and no DOM.
// A falling item is { kind, x, y, vy, vx, r, spin, spinSpeed, wobble }.
// kinds: shard (+points), nova (+big points, explodes on the ground),
// scrap (damages the skiff), magnet / shield (power-ups).
import { CONFIG } from './config.js';
import { weightedPick } from './random.js';

export function makeWorld(rng) {
  const world = {
    skiffX: CONFIG.width / 2,
    items: [],
    particles: [],
    floaters: [], // rising "+10" score popups
    hull: CONFIG.maxHull,
    score: 0,
    combo: 0,
    bestCombo: 0,
    wave: 1,
    resolved: 0, // items resolved (caught or landed) this wave
    spawned: 0,
    spawnTimer: 0.6,
    storm: false,
    stormLeft: 0,
    magnetTimer: 0,
    shieldTimer: 0,
    shieldBlocks: 0,
    shardsCaught: 0,
    novasCaught: 0,
    scrapDodged: 0,
    time: 0,
    flash: 0, // red damage flash, seconds remaining
    banner: '', // centre-screen announcement, e.g. "WAVE 2"
    bannerTimer: 0,
    over: false,
    overReason: '',
    events: [], // one-frame event log the loop turns into sounds
  };

  function fallSpeed() {
    const base = CONFIG.baseFallSpeed + (world.wave - 1) * CONFIG.fallSpeedPerWave;
    return base * (0.9 + rng() * 0.25);
  }

  function spawnInterval() {
    const base = Math.max(
      CONFIG.minSpawnInterval,
      CONFIG.baseSpawnInterval - (world.wave - 1) * CONFIG.spawnIntervalPerWave,
    );
    return base * (0.75 + rng() * 0.5);
  }

  function spawnItem(kind, x, y) {
    const weights = { ...CONFIG.weights };
    if (world.wave < 2) weights.nova = 0; // novas only from wave 2
    if (world.wave < 3) weights.scrap = Math.round(weights.scrap * 0.6);
    const picked = kind ?? weightedPick(rng, weights);
    const item = {
      kind: picked,
      x: x ?? (40 + rng() * (CONFIG.width - 80)),
      y: y ?? -24,
      vy: fallSpeed() * (picked === 'nova' ? 1.45 : 1),
      vx: (rng() - 0.5) * 36,
      r: picked === 'nova' ? 17 : picked === 'scrap' ? 16 : picked === 'shard' ? 13 : 14,
      spin: rng() * Math.PI * 2,
      spinSpeed: (rng() - 0.5) * 4,
      wobble: rng() * Math.PI * 2,
    };
    world.items.push(item);
    world.spawned++;
    return item;
  }

  function burst(n, kinds) {
    for (let i = 0; i < n; i++) {
      spawnItem(kinds ? kinds[i % kinds.length] : undefined, undefined, -24 - i * 34);
    }
  }

  function addFloater(x, y, text, colour) {
    world.floaters.push({ x, y, text, colour, life: 1 });
  }

  function addParticles(x, y, colour, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const v = (0.3 + rng() * 0.7) * speed;
      world.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 40,
        life: 0.5 + rng() * 0.5,
        maxLife: 1,
        r: 1.5 + rng() * 2.5,
        colour,
      });
    }
  }

  function startWave(n) {
    world.wave = n;
    world.resolved = 0;
    world.spawned = 0;
    world.spawnTimer = 0.7;
    world.storm = n % CONFIG.stormEveryWave === 0;
    world.stormLeft = world.storm ? 3 : 0;
    world.banner = world.storm ? `WAVE ${n} — COMET STORM` : `WAVE ${n}`;
    world.bannerTimer = 1.6;
    world.events.push('wave');
  }

  function loseHull(reason, x, y) {
    if (world.shieldTimer > 0) {
      world.shieldTimer = 0;
      world.shieldBlocks++;
      world.events.push('shield');
      addFloater(x, y - 30, 'SHIELD BLOCKED IT', '#7aa8ff');
      addParticles(x, y, '#7aa8ff', 18, 220);
      return;
    }
    world.hull--;
    world.combo = 0;
    world.flash = 0.35;
    world.events.push('hit');
    addParticles(x, y, '#ff5a6e', 26, 260);
    if (world.hull <= 0) {
      world.over = true;
      world.overReason = reason;
      world.events.push('over');
    }
  }

  function catchItem(item) {
    const netHalf = (CONFIG.skiffWidth + (world.magnetTimer > 0 ? CONFIG.magnetWidthBonus : 0)) / 2;
    void netHalf;
    if (item.kind === 'shard' || item.kind === 'nova') {
      world.combo = Math.min(world.combo + 1, CONFIG.comboWindow);
      world.bestCombo = Math.max(world.bestCombo, world.combo);
      const base = item.kind === 'nova' ? CONFIG.scores.nova : CONFIG.scores.shard;
      const gained = base * world.combo;
      world.score += gained;
      if (item.kind === 'nova') world.novasCaught++;
      else world.shardsCaught++;
      addFloater(item.x, item.y - 12, `+${gained}`, item.kind === 'nova' ? '#ffd23f' : '#54e8ff');
      addParticles(item.x, item.y, item.kind === 'nova' ? '#ffd23f' : '#54e8ff', item.kind === 'nova' ? 22 : 12, 180);
      world.events.push(item.kind === 'nova' ? 'nova' : 'catch');
    } else if (item.kind === 'scrap') {
      loseHull('scrap hit the skiff', item.x, item.y);
    } else if (item.kind === 'magnet') {
      world.magnetTimer = CONFIG.powerupSeconds;
      addFloater(item.x, item.y - 12, 'WIDE NET!', '#7dff8a');
      world.events.push('powerup');
    } else if (item.kind === 'shield') {
      world.shieldTimer = CONFIG.powerupSeconds;
      addFloater(item.x, item.y - 12, 'SHIELD UP!', '#7aa8ff');
      world.events.push('powerup');
    }
  }

  function landItem(item) {
    if (item.kind === 'shard') {
      if (world.combo > 0) addFloater(item.x, CONFIG.groundY - 8, 'COMBO LOST', '#9fb0d8');
      world.combo = 0;
      addParticles(item.x, CONFIG.groundY, '#54e8ff', 8, 120);
    } else if (item.kind === 'nova') {
      // A nova that reaches the ground detonates: it costs a hull.
      addParticles(item.x, CONFIG.groundY, '#ffd23f', 30, 320);
      world.events.push('boom');
      loseHull('a nova detonated on the ground', item.x, CONFIG.groundY);
    } else if (item.kind === 'scrap') {
      world.scrapDodged++;
      addParticles(item.x, CONFIG.groundY, '#ff5a6e', 6, 100);
    }
    // Power-ups that land are simply gone.
  }

  // Advance the world by dt seconds. `steer` is -1, 0 or 1 from keys;
  // `mouseX` (canvas coords) overrides steering when present.
  function update(dt, steer, mouseX) {
    world.time += dt;
    if (world.flash > 0) world.flash -= dt;
    if (world.bannerTimer > 0) world.bannerTimer -= dt;
    if (world.magnetTimer > 0) world.magnetTimer -= dt;
    if (world.shieldTimer > 0) world.shieldTimer -= dt;

    // Move the skiff.
    const half = CONFIG.skiffWidth / 2;
    if (mouseX !== null && mouseX !== undefined) {
      const target = Math.max(half, Math.min(CONFIG.width - half, mouseX));
      const diff = target - world.skiffX;
      const maxStep = CONFIG.skiffSpeed * 1.6 * dt;
      world.skiffX += Math.max(-maxStep, Math.min(maxStep, diff));
    } else if (steer !== 0) {
      world.skiffX += steer * CONFIG.skiffSpeed * dt;
      world.skiffX = Math.max(half, Math.min(CONFIG.width - half, world.skiffX));
    }

    // Spawn, until this wave's quota is out; the wave ends once every
    // spawned item has been caught or has landed.
    if (!world.over && world.spawned < CONFIG.waveQuota) {
      world.spawnTimer -= dt;
      if (world.spawnTimer <= 0) {
        if (world.storm && world.stormLeft > 0) {
          burst(3, ['shard', 'shard', 'nova']);
          world.stormLeft--;
          world.spawnTimer = 1.1;
        } else {
          spawnItem();
          world.spawnTimer = spawnInterval();
        }
      }
    }

    // Move items, resolve catches and landings.
    const catchY = CONFIG.skiffY;
    const netHalf = (CONFIG.skiffWidth + (world.magnetTimer > 0 ? CONFIG.magnetWidthBonus : 0)) / 2;
    const remaining = [];
    for (const item of world.items) {
      item.y += item.vy * dt;
      item.x += item.vx * dt + Math.sin(world.time * 3 + item.wobble) * 12 * dt;
      item.spin += item.spinSpeed * dt;
      if (item.x < 16) { item.x = 16; item.vx = Math.abs(item.vx); }
      if (item.x > CONFIG.width - 16) { item.x = CONFIG.width - 16; item.vx = -Math.abs(item.vx); }

      const inNetX = Math.abs(item.x - world.skiffX) <= netHalf;
      const atSkiff = item.y >= catchY - 14 && item.y <= catchY + 22;
      if (inNetX && atSkiff) {
        catchItem(item);
        world.resolved++;
        continue;
      }
      if (item.y >= CONFIG.groundY) {
        landItem(item);
        world.resolved++;
        continue;
      }
      remaining.push(item);
    }
    world.items = remaining;

    // Particles and floaters.
    for (const p of world.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.life -= dt;
    }
    world.particles = world.particles.filter((p) => p.life > 0);
    for (const f of world.floaters) {
      f.y -= 42 * dt;
      f.life -= dt * 0.9;
    }
    world.floaters = world.floaters.filter((f) => f.life > 0);

    // Wave complete: everything spawned this wave resolved.
    if (!world.over && world.resolved >= CONFIG.waveQuota && world.items.length === 0) {
      const bonus = 25 * world.wave;
      world.score += bonus;
      addFloater(CONFIG.width / 2, 260, `WAVE BONUS +${bonus}`, '#ffd23f');
      world.events.push('clear');
      startWave(world.wave + 1);
    }
  }

  function reset() {
    world.skiffX = CONFIG.width / 2;
    world.items = [];
    world.particles = [];
    world.floaters = [];
    world.hull = CONFIG.maxHull;
    world.score = 0;
    world.combo = 0;
    world.bestCombo = 0;
    world.resolved = 0;
    world.spawned = 0;
    world.spawnTimer = 0.6;
    world.storm = false;
    world.stormLeft = 0;
    world.magnetTimer = 0;
    world.shieldTimer = 0;
    world.shieldBlocks = 0;
    world.shardsCaught = 0;
    world.novasCaught = 0;
    world.scrapDodged = 0;
    world.flash = 0;
    world.over = false;
    world.overReason = '';
    world.events = [];
    startWave(1);
  }

  reset();
  return { world, update, reset, startWave, spawnItem, burst };
}
