// Emberwood — every sound is synthesized with WebAudio: no audio files,
// no network, just oscillators and filtered noise shaped into chops,
// pickups, growls, fire crackle and the dawn and dusk chimes.
export function createAudio() {
  return {
    ctx: null,
    master: null,
    muted: false,
    fireTimer: 0,
    fireNodes: null,
  };
}

/** Create the context on the first user gesture; browsers demand that. */
export function ensureAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return true;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(audio.ctx.destination);
    return true;
  } catch {
    return false;
  }
}

function tone(audio, freq, dur, type, vol, slideTo) {
  if (!audio.ctx || audio.muted) return;
  const now = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function noise(audio, dur, vol, filterFreq, type = 'lowpass') {
  if (!audio.ctx || audio.muted) return;
  const now = audio.ctx.currentTime;
  const length = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
  const buffer = audio.ctx.createBuffer(1, length, audio.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  const source = audio.ctx.createBufferSource();
  source.buffer = buffer;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(audio.master);
  source.start(now);
  source.stop(now + dur);
}

/** The axe bites wood: a woody knock and a soft thud. */
export function soundChop(audio) {
  tone(audio, 180, 0.08, 'triangle', 0.5, 90);
  noise(audio, 0.06, 0.35, 900);
}

/** A rock chips: a bright, hard tick. */
export function soundStone(audio) {
  tone(audio, 950, 0.05, 'square', 0.18, 700);
  noise(audio, 0.05, 0.25, 2400, 'highpass');
}

/** Berries plucked: two soft pops, high and higher. */
export function soundPickup(audio) {
  tone(audio, 660, 0.09, 'sine', 0.4);
  setTimeout(() => tone(audio, 880, 0.12, 'sine', 0.35), 70);
}

/** Something built: a low wooden knock and a warm chord. */
export function soundCraft(audio) {
  tone(audio, 140, 0.12, 'triangle', 0.5, 100);
  setTimeout(() => tone(audio, 330, 0.2, 'sine', 0.3), 90);
  setTimeout(() => tone(audio, 495, 0.25, 'sine', 0.25), 160);
}

/** A wolf growls: a low sawtooth that wobbles down. */
export function soundGrowl(audio) {
  tone(audio, 85, 0.7, 'sawtooth', 0.28, 55);
  noise(audio, 0.6, 0.12, 300);
}

/** A bite lands: a short snarl and a thump. */
export function soundBite(audio) {
  noise(audio, 0.18, 0.4, 500);
  tone(audio, 120, 0.15, 'sawtooth', 0.3, 70);
}

/** The axe swings through the air. */
export function soundSwing(audio) {
  noise(audio, 0.14, 0.22, 1400, 'bandpass');
}

/** Eating: a soft crunch. */
export function soundEat(audio) {
  noise(audio, 0.1, 0.3, 800);
  setTimeout(() => noise(audio, 0.1, 0.25, 700), 120);
}

/** Dawn: a rising fifth, warm and open. */
export function soundDawn(audio) {
  tone(audio, 392, 0.6, 'sine', 0.3);
  setTimeout(() => tone(audio, 587, 0.8, 'sine', 0.28), 200);
}

/** Nightfall: a falling minor third, low and cold. */
export function soundNight(audio) {
  tone(audio, 330, 0.7, 'sine', 0.3);
  setTimeout(() => tone(audio, 262, 0.9, 'sine', 0.28), 220);
}

/** Rain starts: a hush of filtered noise. */
export function soundRain(audio) {
  noise(audio, 1.2, 0.12, 1200, 'bandpass');
}

/**
 * Fire crackle: called every frame near a fire; now and then it pops.
 * The pop rate rises with the number of fires burning.
 */
export function updateFireSound(audio, fireCount, dt) {
  if (!audio.ctx || audio.muted || fireCount === 0) return;
  audio.fireTimer -= dt;
  if (audio.fireTimer <= 0) {
    audio.fireTimer = 0.25 + Math.random() * 0.7;
    noise(audio, 0.05, 0.12 + Math.random() * 0.15, 1800 + Math.random() * 1200, 'bandpass');
  }
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
  return audio.muted;
}
