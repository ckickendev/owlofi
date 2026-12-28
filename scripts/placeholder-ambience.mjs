import { SAMPLE_RATE } from './audio-utils.mjs';
import { mulberry32 } from './random.mjs';

/** Loops repeat every 60 s, so everything periodic must divide 60. */
const LOOP_SEC = 60;

/** Noise between two one-pole filters: soft edges, no ringing. */
function bandNoise(frames, rng, lowHz, highHz) {
  const out = new Float32Array(frames);
  const a = 1 - Math.exp((-2 * Math.PI * highHz) / SAMPLE_RATE);
  const b = 1 - Math.exp((-2 * Math.PI * lowHz) / SAMPLE_RATE);
  let lp1 = 0;
  let lp2 = 0;
  let low = 0;
  for (let i = 0; i < frames; i++) {
    lp1 += a * (rng() * 2 - 1 - lp1);
    lp2 += a * (lp1 - lp2);
    low += b * (lp2 - low);
    out[i] = lp2 - low;
  }
  return out;
}

/** Scales to a known RMS, so the mix below reads as plain proportions. */
function atRms(samples, rms) {
  let sum = 0;
  for (const s of samples) {
    sum += s * s;
  }
  const gain = rms / Math.sqrt(sum / samples.length);
  return samples.map((s) => s * gain);
}

function renderChannels(durationSec, seed, renderOne) {
  const frames = Math.round(durationSec * SAMPLE_RATE);
  // Different noise on each side; events are shared through `events`.
  return {
    left: renderOne(frames, mulberry32(seed), 0),
    right: renderOne(frames, mulberry32(seed + 1), 1),
  };
}

/** Carriage hum with a soft double knock from the rail joints. */
export function renderTrainAmbience(durationSec, seed) {
  return renderChannels(durationSec, seed, (frames, rng) => {
    const rumble = atRms(bandNoise(frames, rng, 50, 220), 0.1);
    const air = atRms(bandNoise(frames, rng, 250, 900), 0.05);
    const knock = atRms(bandNoise(frames, rng, 120, 420), 0.16);
    const out = new Float32Array(frames);
    for (let i = 0; i < frames; i++) {
      const t = i / SAMPLE_RATE;
      const sway = 0.88 + 0.12 * Math.sin((2 * Math.PI * t) / 7.5);
      const beat = t % 2.5;
      const joint = knockShape(beat - 0.5) + 0.75 * knockShape(beat - 0.78);
      out[i] = (rumble[i] + air[i]) * sway + knock[i] * joint;
    }
    return out;
  });
}

/** 15 ms in, about 90 ms out: a knock that is felt more than heard. */
function knockShape(age) {
  if (age < 0 || age > 0.8) {
    return 0;
  }
  return Math.min(1, age / 0.015) * Math.exp(-age / 0.09);
}

/** Low breath of a small fire with quiet, uneven crackles. */
export function renderFireAmbience(durationSec, seed) {
  const pops = [];
  const eventRng = mulberry32(seed + 77);
  for (let t = 0; t < durationSec; t += -Math.log(1 - eventRng()) / 7) {
    pops.push({
      start: Math.round(t * SAMPLE_RATE),
      // Many tiny pops, few larger ones, none that startle.
      level: 0.03 + 0.13 * eventRng() ** 4,
      decay: (0.002 + 0.007 * eventRng()) * SAMPLE_RATE,
      pan: 0.3 + 0.4 * eventRng(),
    });
  }
  return renderChannels(durationSec, seed, (frames, rng, side) => {
    const breath = atRms(bandNoise(frames, rng, 60, 320), 0.09);
    const hiss = atRms(bandNoise(frames, rng, 500, 2600), 0.022);
    const crackle = atRms(bandNoise(frames, rng, 700, 4200), 1);
    const out = new Float32Array(frames);
    for (let i = 0; i < frames; i++) {
      const a = (2 * Math.PI * i) / SAMPLE_RATE;
      const flicker =
        0.82 + 0.1 * Math.sin(a / 6) + 0.08 * Math.sin(a / 2.5 + 1);
      out[i] = (breath[i] + hiss[i]) * flicker;
    }
    for (const pop of pops) {
      const gain = pop.level * (side === 0 ? 1 - pop.pan : pop.pan) * 2;
      const end = Math.min(frames, pop.start + Math.round(pop.decay * 7));
      for (let i = pop.start; i < end; i++) {
        const age = i - pop.start;
        out[i] +=
          crackle[i] * gain * Math.min(1, age / 24) * Math.exp(-age / pop.decay);
      }
    }
    return out;
  });
}

/** Far-off traffic: a steady city floor and a few cars passing slowly. */
export function renderCityAmbience(durationSec, seed) {
  const cars = [
    { at: 8, width: 3.2, level: 0.8, from: 0.2 },
    { at: 21, width: 4.0, level: 0.55, from: 0.8 },
    { at: 34, width: 2.8, level: 0.9, from: 0.7 },
    { at: 49, width: 3.6, level: 0.65, from: 0.3 },
  ];
  return renderChannels(durationSec, seed, (frames, rng, side) => {
    const floor = atRms(bandNoise(frames, rng, 60, 380), 0.09);
    const air = atRms(bandNoise(frames, rng, 300, 1100), 0.03);
    const tyres = atRms(bandNoise(frames, rng, 180, 800), 0.07);
    const out = new Float32Array(frames);
    for (let i = 0; i < frames; i++) {
      const t = (i / SAMPLE_RATE) % LOOP_SEC;
      let passing = 0;
      for (const car of cars) {
        const x = (t - car.at) / car.width;
        // Moves from one side to the other while it passes.
        const across = 0.5 + 0.5 * Math.tanh(x);
        const pan = car.from + (1 - 2 * car.from) * across;
        passing += car.level * Math.exp(-x * x) * (side === 0 ? 1 - pan : pan);
      }
      out[i] = floor[i] + air[i] + tyres[i] * passing * 1.4;
    }
    return out;
  });
}
