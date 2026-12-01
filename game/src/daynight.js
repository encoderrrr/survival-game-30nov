// Emberwood — the day and night cycle, and the weather that rides on it:
// rain that slows you and chills you, and fog that rolls in at dawn.
import { DAY_SECONDS, NIGHT_SECONDS, CYCLE_SECONDS, WEATHER } from './config.js';
import { mulberry32, float } from './random.js';

export function createClock(seed) {
  return {
    rng: mulberry32(seed ^ 0x9e3779b9),
    // Start mid-morning of day one, so the player has a full day to prepare.
    time: DAY_SECONDS * 0.25,
    day: 1,
    raining: false,
    rainLeft: 0,
    nextRainAt: float(mulberry32(seed ^ 0x1234567), 30, 70),
    fog: 0,
    dawnChimeDone: false,
    nightAnnounced: false,
  };
}

/**
 * Advance the clock. Returns events for the main loop: a new day dawning,
 * night falling, rain starting or stopping.
 */
export function updateClock(clock, dt) {
  const events = [];
  const wasNight = isNight(clock);
  const wasDay = clock.day;
  clock.time += dt;
  if (clock.time >= CYCLE_SECONDS) {
    clock.time -= CYCLE_SECONDS;
    clock.day += 1;
    clock.nightAnnounced = false;
    clock.dawnChimeDone = false;
    events.push({ type: 'dawn', day: clock.day });
  }
  const night = isNight(clock);
  if (night && !wasNight && !clock.nightAnnounced) {
    clock.nightAnnounced = true;
    events.push({ type: 'nightfall', day: clock.day });
  }
  if (!night && wasNight && !clock.dawnChimeDone) {
    clock.dawnChimeDone = true;
  }

  // Rain comes and goes on its own schedule, more likely after midday.
  if (clock.raining) {
    clock.rainLeft -= dt;
    if (clock.rainLeft <= 0) {
      clock.raining = false;
      clock.nextRainAt = float(clock.rng, 40, 90);
      events.push({ type: 'rainStop' });
    }
  } else {
    clock.nextRainAt -= dt;
    if (clock.nextRainAt <= 0 && clock.rng() < WEATHER.rainChancePerDay + 0.2) {
      clock.raining = true;
      clock.rainLeft = float(clock.rng, WEATHER.rainMin, WEATHER.rainMax);
      events.push({ type: 'rainStart' });
    } else if (clock.nextRainAt <= 0) {
      clock.nextRainAt = float(clock.rng, 30, 60);
    }
  }

  // Fog thickens at dawn and burns off as the sun climbs.
  const dawnDistance = Math.abs(clock.time - 0);
  const fogTarget = clock.time < WEATHER.fogAtDawn ? 0.55 : 0;
  clock.fog += (fogTarget - clock.fog) * Math.min(1, dt * 0.25);
  return events;
}

/** True once the sun is down. */
export function isNight(clock) {
  return clock.time >= DAY_SECONDS;
}

/** 0 at dawn, 1 at dusk: how far through the daylight the day is. */
export function dayProgress(clock) {
  return Math.min(1, clock.time / DAY_SECONDS);
}

/** 0 at dusk, 1 at the small hours: how far through the night it is. */
export function nightProgress(clock) {
  if (!isNight(clock)) return 0;
  return Math.min(1, (clock.time - DAY_SECONDS) / NIGHT_SECONDS);
}

/** 0 in full daylight, 1 in the deep night: how dark the world should be. */
export function darkness(clock) {
  if (!isNight(clock)) {
    const p = dayProgress(clock);
    if (p > 0.92) return (p - 0.92) / 0.08 * 0.35;
    return 0;
  }
  const p = nightProgress(clock);
  if (p < 0.12) return 0.35 + (p / 0.12) * 0.55;
  if (p > 0.9) return 0.9 - ((p - 0.9) / 0.1) * 0.55;
  return 0.9;
}

/** A clock reading for the HUD: "Day 3 · 21:40". Dawn is 06:00. */
export function clockLabel(clock) {
  const minutes = (360 + Math.floor((clock.time / CYCLE_SECONDS) * 24 * 60)) % 1440;
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  return { day: clock.day, time: `${hh}:${mm}`, night: isNight(clock) };
}
