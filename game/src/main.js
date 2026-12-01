// Emberwood — the game itself: the loop that ties the world, the
// woodcutter, the creatures, the clock and the weather together, and the
// states a run moves through: title, play, and the woods taking you.
import { VIEW, WORLD, PLAYER, DEER } from './config.js';
import { buildWorld, updateWorld } from './world.js';
import { createPlayer, movePlayer, drainPlayer, hurtPlayer, eatFromPack, scoreBreakdown, axeDamage } from './player.js';
import { createGather, updateGather } from './gather.js';
import { createStructures, canCraft, craftBlockReason, craft, nearestCampfire, insideShelter } from './craft.js';
import { createCreatures, spawnNightWolves, spawnDeer, updateWolves, updateDeer, axeHit } from './creatures.js';
import { createClock, updateClock, isNight } from './daynight.js';
import { createInput, attachInput, wasPressed, endFrame, mouseInCanvas } from './input.js';
import {
  createAudio, ensureAudio, soundChop, soundStone, soundPickup, soundCraft,
  soundGrowl, soundBite, soundSwing, soundEat, soundDawn, soundNight,
  soundRain, updateFireSound, toggleMute,
} from './audio.js';
import { createRenderer, render, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';

const FIRE_WARMTH_RANGE = 210;

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = createRenderer(canvas);
    this.input = createInput();
    this.audio = createAudio();
    this.time = 0;
    this.screen = SCREEN_TITLE;
    this.score = { days: 0, craft: 0, wolves: 0, deer: 0, total: 0 };
    this.toasts = [];
    this.particles = [];
    this.rainDrops = [];
    this.deerTimer = 4;
    this.waveTimer = 0;
    this.canCraft = {};
    this.reset();
    attachInput(this.input, canvas);
    this.rainDrops = Array.from({ length: 130 }, () => this.newRainDrop(true));
  }

  /** A fresh run: a new island, a fed and warm woodcutter, day one. */
  reset() {
    this.world = buildWorld(WORLD.seed);
    this.player = createPlayer();
    this.structures = createStructures();
    this.creatures = createCreatures(WORLD.seed);
    this.clock = createClock(WORLD.seed);
    this.gather = createGather();
    this.toasts = [];
    this.particles = [];
    this.deerTimer = 4;
    this.waveTimer = 0;
    this.screen = SCREEN_TITLE;
    this.camera = { x: 0, y: 0 };
    this.centreCamera();
    this.updateCraftAvailability();
  }

  centreCamera() {
    this.camera.x = Math.max(0, Math.min(WORLD.width - VIEW.width, this.player.x - VIEW.width / 2));
    this.camera.y = Math.max(0, Math.min(WORLD.height - VIEW.height, this.player.y - VIEW.height / 2));
  }

  /** Recompute which recipes the player can afford, for the bench's colours. */
  updateCraftAvailability() {
    this.player.nearFire = nearestCampfire(this.structures, this.player.x, this.player.y, FIRE_WARMTH_RANGE) !== null;
    for (const name of ['campfire', 'torch', 'shelter', 'cook', 'sturdyAxe']) {
      this.canCraft[name] = canCraft(this.player, name);
    }
  }

  toast(text, color = '#fff') {
    this.toasts.push({ text, color, life: 3.2 });
    if (this.toasts.length > 4) this.toasts.shift();
  }

  burst(x, y, color, count, speed = 120) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 40,
        life: 0.5 + Math.random() * 0.5,
        maxLife: 1,
        size: 3 + Math.random() * 4,
        color,
        shape: 'chip',
      });
    }
  }

  newRainDrop(anywhere) {
    return {
      x: this.camera.x + Math.random() * (VIEW.width + 200) - 100,
      y: anywhere ? Math.random() * VIEW.height : -20,
      speed: 520 + Math.random() * 160,
    };
  }

  /** One step of the living game. */
  update(dt) {
    this.time += dt;
    const player = this.player;
    const night = isNight(this.clock);

    // The clock: dawns, nightfalls and weather, each with its sound.
    for (const event of updateClock(this.clock, dt)) {
      if (event.type === 'dawn') {
        player.daysSurvived = this.clock.day - 1;
        this.toast(`Day ${this.clock.day} dawns — you survived the night`, '#ffd23e');
        soundDawn(this.audio);
      } else if (event.type === 'nightfall') {
        const count = spawnNightWolves(this.creatures, player, this.clock.day);
        this.toast(`Night falls — ${count} ${count === 1 ? 'wolf' : 'wolves'} abroad`, '#ff8a7a');
        soundNight(this.audio);
        this.waveTimer = 25;
      } else if (event.type === 'rainStart') {
        this.toast('Rain sets in — it slows you and chills you', '#aab4ff');
        soundRain(this.audio);
      } else if (event.type === 'rainStop') {
        this.toast('The rain lets up', '#aab4ff');
      }
    }
    player.daysSurvived = Math.max(player.daysSurvived, this.clock.day - 1);

    // A second wave if the night's wolves are all dealt with and it is dark still.
    if (night && this.creatures.wolves.length === 0) {
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) {
        spawnNightWolves(this.creatures, player, this.clock.day);
        this.toast('More wolves slip out of the dark', '#ff8a7a');
        this.waveTimer = 30;
      }
    }

    // Warmth's geography: fire, shelter, torch.
    const fire = nearestCampfire(this.structures, player.x, player.y, FIRE_WARMTH_RANGE);
    player.nearFire = fire !== null;
    const shelter = insideShelter(this.structures, player.x, player.y);
    this.updateCraftAvailability();

    movePlayer(player, this.input, dt, this.clock.raining);
    const drainNote = drainPlayer(player, dt, night, this.clock.raining, fire !== null, shelter !== null);
    if (drainNote === 'freezing') this.toast('You are freezing — get to a fire', '#7ab8ff');
    if (drainNote === 'starving') this.toast('You are starving — eat something', '#ff9a5a');
    if (drainNote === 'cold' && player.dead) {
      this.endRun('The cold took you.');
    }

    // Torch fuel burns down.
    if (player.torchLit) {
      player.torchFuel -= dt;
      if (player.torchFuel <= 0) {
        player.torchLit = false;
        this.toast('Your torch gutters out', '#ffb08a');
      }
    }

    // Gathering: hold E and the work fills up, then the land gives.
    const gathered = updateGather(this.gather, player, this.world, this.input, dt);
    if (gathered) {
      const node = gathered.node;
      const result = gathered.result;
      if (result.wood) player.wood += result.wood;
      if (result.stone) player.stone += result.stone;
      if (result.berries) player.berries += result.berries;
      if (node.kind === 'tree' || node.kind === 'stump') soundChop(this.audio);
      else if (node.kind === 'rock') soundStone(this.audio);
      else soundPickup(this.audio);
      this.burst(node.x, node.y, node.kind === 'rock' ? '#9a9da0' : '#7a5c3e', 8);
      const got = result.wood ? `+${result.wood} wood` : result.stone ? `+${result.stone} stone` : `+${result.berries} berries`;
      this.toast(got, '#b8e986');
    }
    updateWorld(this.world, dt);

    // The axe: click swings it toward the mouse.
    player.attackCooldown -= dt;
    if (this.input.clicked && player.attackCooldown <= 0 && this.screen === SCREEN_PLAY) {
      ensureAudio(this.audio);
      const mouse = mouseInCanvas(this.input, this.canvas);
      const worldX = mouse.x + this.camera.x;
      const worldY = mouse.y + this.camera.y;
      const dx = worldX - player.x;
      const dy = worldY - player.y;
      const len = Math.hypot(dx, dy) || 1;
      player.faceX = dx / len;
      player.faceY = dy / len;
      player.attackCooldown = PLAYER.attackCooldown;
      player.swing = 0.001;
      soundSwing(this.audio);
      const hits = axeHit(this.creatures, player, axeDamage(player));
      for (const hit of hits) {
        this.burst(hit.creature.x, hit.creature.y, '#c0392b', 10, 160);
        this.renderer.shake = 6;
        if (hit.kind === 'wolf') {
          if (hit.killed) {
            player.wolvesDriven += 1;
            player.food += 2;
            this.toast('Wolf driven off — +2 meat', '#ffd23e');
          } else {
            soundBite(this.audio);
          }
        } else if (hit.kind === 'deer') {
          if (hit.killed) {
            player.deerTaken += 1;
            player.food += DEER.meat;
            this.toast(`Deer taken — +${DEER.meat} meat`, '#ffd23e');
          }
        }
      }
    }
    if (player.swing > 0) {
      player.swing += dt * 6;
      if (player.swing > Math.PI * 2) player.swing = 0;
    }

    // Crafting keys and eating keys.
    const craftKeys = { Digit1: 'campfire', Digit2: 'torch', Digit3: 'shelter', Digit4: 'cook', Digit5: 'sturdyAxe' };
    for (const [code, name] of Object.entries(craftKeys)) {
      if (wasPressed(this.input, code)) {
        const built = craft(player, this.structures, name);
        if (built) {
          soundCraft(this.audio);
          this.burst(player.x + player.faceX * 50, player.y + player.faceY * 50, '#ffd23e', 12);
          this.toast(
            built.built === 'meal' ? 'Cooked a hearty meal' :
            built.built === 'torch' ? 'Torch lit — the dark keeps its distance' :
            built.built === 'sturdyAxe' ? 'A sturdier axe — it bites deeper' :
            built.built === 'campfire' ? 'Campfire built — warmth and light' :
            'Shelter raised — rest heals here',
            '#ffd23e',
          );
        } else {
          this.toast(craftBlockReason(player, name), '#ccc');
        }
      }
    }
    if (wasPressed(this.input, 'KeyQ')) {
      const ate = eatFromPack(player, 'berries');
      if (ate) {
        soundEat(this.audio);
        this.toast('Ate berries (+hunger)', '#b8e986');
      } else this.toast('No berries in your pack', '#ccc');
    }
    if (wasPressed(this.input, 'KeyF')) {
      const ate = eatFromPack(player, 'food');
      if (ate) {
        soundEat(this.audio);
        this.toast('Ate a hearty meal (+hunger, +health)', '#b8e986');
      } else this.toast('No meals in your pack — cook at a fire', '#ccc');
    }
    if (wasPressed(this.input, 'KeyM')) {
      const muted = toggleMute(this.audio);
      this.toast(muted ? 'Sound off' : 'Sound on', '#ccc');
    }

    // Creatures: wolves bite, deer bolt.
    const bites = updateWolves(this.creatures, player, this.structures, dt, night);
    for (const bite of bites) {
      const killed = hurtPlayer(player, bite.damage);
      this.renderer.flash = 1;
      this.renderer.shake = 8;
      soundBite(this.audio);
      this.toast('A wolf bites you!', '#ff8a7a');
      if (killed) this.endRun('A wolf brought you down.');
    }
    updateDeer(this.creatures, player, dt);
    if (!night && this.creatures.deer.length < 3) {
      this.deerTimer -= dt;
      if (this.deerTimer <= 0) {
        spawnDeer(this.creatures);
        this.deerTimer = 9;
      }
    }

    // A wolf's growl, now and then, so the dark is heard before it is seen.
    for (const wolf of this.creatures.wolves) {
      if (wolf.growlTimer <= 0) {
        const dist = Math.hypot(wolf.x - player.x, wolf.y - player.y);
        if (dist < 420) soundGrowl(this.audio);
        wolf.growlTimer = 4 + Math.random() * 5;
      }
    }

    // Fire crackle and embers; smoke rises from every fire.
    updateFireSound(this.audio, this.structures.campfires.length, dt);
    for (const fireStruct of this.structures.campfires) {
      if (Math.random() < dt * 8) {
        this.particles.push({
          x: fireStruct.x + (Math.random() - 0.5) * 14,
          y: fireStruct.y - 10,
          vx: (Math.random() - 0.5) * 12,
          vy: -46 - Math.random() * 30,
          life: 0.7 + Math.random() * 0.5,
          maxLife: 1.2,
          size: 2 + Math.random() * 2.5,
          color: Math.random() < 0.5 ? '#ff9a2e' : '#ffd23e',
          shape: 'ember',
        });
      }
      if (Math.random() < dt * 2) {
        this.particles.push({
          x: fireStruct.x + (Math.random() - 0.5) * 10,
          y: fireStruct.y - 30,
          vx: (Math.random() - 0.5) * 8,
          vy: -26,
          life: 1.6,
          maxLife: 1.6,
          size: 6 + Math.random() * 6,
          color: 'rgba(120, 120, 120, 0.5)',
          shape: 'smoke',
        });
      }
    }

    // Rain falls across the view.
    if (this.clock.raining) {
      for (const drop of this.rainDrops) {
        drop.y += drop.speed * dt;
        drop.x -= 60 * dt;
        if (drop.y > VIEW.height + 20) Object.assign(drop, this.newRainDrop(false));
      }
    }

    // Particles live and die.
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 30 * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    // Toasts fade.
    for (const toast of this.toasts) toast.life -= dt;
    this.toasts = this.toasts.filter((toast) => toast.life > 0);

    this.renderer.flash = Math.max(0, this.renderer.flash - dt * 2.2);
    this.renderer.shake = Math.max(0, this.renderer.shake - dt * 26);

    this.centreCamera();
    endFrame(this.input);
  }

  /** The run is over: tally the score and show the death screen. */
  endRun(cause) {
    this.player.daysSurvived = Math.max(this.player.daysSurvived, this.clock.day - 1);
    this.score = scoreBreakdown(this.player);
    this.screen = SCREEN_OVER;
    this.toast(cause, '#ff8a7a');
  }

  /** One frame: step the living game, then draw it. */
  frame(dt) {
    if (this.screen === SCREEN_PLAY) this.update(dt);
    else if (this.screen === SCREEN_TITLE) {
      this.time += dt;
      // The title's world breathes: fog drifts, the fire of the clearing is still.
      this.clock.fog = 0.55;
      if (wasPressed(this.input, 'Enter')) {
        ensureAudio(this.audio);
        this.screen = SCREEN_PLAY;
        this.toast('Gather before dark — the first night is coming', '#ffd23e');
      }
      endFrame(this.input);
    } else if (this.screen === SCREEN_OVER) {
      this.time += dt;
      if (wasPressed(this.input, 'KeyR')) {
        this.reset();
        this.screen = SCREEN_PLAY;
        ensureAudio(this.audio);
      }
      endFrame(this.input);
    }
    render(this.renderer, this);
  }

  /** The loop: a clamped step, so a slow frame never jumps the clock. */
  start() {
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.frame(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

// ---- boot ----

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const game = new Game(canvas);
window.__emberwood = game;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  // A staged scene: set it, draw one frozen frame, and stop.
  stageShot(shot, game);
  render(game.renderer, game);
} else {
  game.start();
}
