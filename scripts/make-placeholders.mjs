import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SAMPLE_RATE, writeStereoWav } from './audio-utils.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RAW_DIR = path.resolve(__dirname, 'raw', 'rain-window');

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Synthesize a warm chord progression track with distinct voicing & timbre.
 */
function renderChordTrack({
  durationSec,
  chordDurationSec,
  chords,
  harmonicWeights,
  tremoloHz,
  tremoloDepth,
  arpeggioOffsetSec,
  seed,
}) {
  const rng = mulberry32(seed);
  const totalFrames = Math.round(durationSec * SAMPLE_RATE);
  const left = new Float32Array(totalFrames);
  const right = new Float32Array(totalFrames);
  const chordFrames = Math.round(chordDurationSec * SAMPLE_RATE);

  const detune = chords.map((chord) => chord.map(() => (rng() - 0.5) * 0.35));

  const phaseOffsetFrames = Math.round(chordDurationSec * 0.5 * SAMPLE_RATE);

  for (let i = 0; i < totalFrames; i++) {
    const t = i / SAMPLE_RATE;
    const shifted = i + phaseOffsetFrames;
    const chordIdx = Math.floor(shifted / chordFrames) % chords.length;
    const localSec = (shifted % chordFrames) / SAMPLE_RATE;
    const chord = chords[chordIdx];

    let sumL = 0;
    let sumR = 0;

    for (let n = 0; n < chord.length; n++) {
      const noteStart = n * arpeggioOffsetSec;
      const noteAge = localSec - noteStart;
      if (noteAge < 0) {
        continue;
      }

      const attack = Math.min(1, noteAge / 0.25);
      const decay = 0.35 + 0.65 * Math.exp(-noteAge / (chordDurationSec * 0.7));
      const releaseLeft = chordDurationSec - localSec;
      const release = 0.35 + 0.65 * Math.min(1, Math.max(0, releaseLeft / 0.45));
      const env = attack * decay * release;

      const baseFreq = midiToHz(chord[n]) + detune[chordIdx][n];
      let sample = 0;
      for (let h = 0; h < harmonicWeights.length; h++) {
        sample += harmonicWeights[h] * Math.sin(2 * Math.PI * baseFreq * (h + 1) * t);
      }

      const pan = chord.length > 1 ? n / (chord.length - 1) : 0.5;
      const gainL = Math.cos(pan * Math.PI * 0.5);
      const gainR = Math.sin(pan * Math.PI * 0.5);

      sumL += sample * env * gainL;
      sumR += sample * env * gainR;
    }

    const tremolo =
      1 - tremoloDepth * 0.5 * (1 - Math.sin(2 * Math.PI * tremoloHz * t));
    const scale = 0.22 * tremolo;
    left[i] = sumL * scale;
    right[i] = sumR * scale;
  }

  return { left, right };
}

/**
 * Synthesize a sustained warm F-major pad with slow breath swells.
 */
function renderPad(durationSec, seed) {
  const rng = mulberry32(seed);
  const totalFrames = Math.round(durationSec * SAMPLE_RATE);
  const left = new Float32Array(totalFrames);
  const right = new Float32Array(totalFrames);

  // Warm Fmaj9 low voicing: F2, C3, G3, A3, E4
  const notes = [41, 48, 55, 57, 64];
  const phasesL = notes.map(() => rng() * Math.PI * 2);
  const phasesR = notes.map(() => rng() * Math.PI * 2);

  for (let i = 0; i < totalFrames; i++) {
    const t = i / SAMPLE_RATE;
    const swell = 0.78 + 0.22 * Math.sin(2 * Math.PI * (t / 10));
    let sumL = 0;
    let sumR = 0;

    for (let n = 0; n < notes.length; n++) {
      const f = midiToHz(notes[n]);
      const drift = 1 + 0.0012 * Math.sin(2 * Math.PI * (0.07 + n * 0.02) * t);
      const w = 1 / (1 + n * 0.35);
      sumL += w * Math.sin(2 * Math.PI * f * drift * t + phasesL[n]);
      sumR += w * Math.sin(2 * Math.PI * (f * 1.0015) * drift * t + phasesR[n]);
    }

    left[i] = sumL * 0.14 * swell;
    right[i] = sumR * 0.14 * swell;
  }

  return { left, right };
}

/**
 * Synthesize gentle steady window rain from filtered pink/brown noise.
 */
function renderRainAmbience(durationSec, seed) {
  const rng = mulberry32(seed);
  const totalFrames = Math.round(durationSec * SAMPLE_RATE);
  const left = new Float32Array(totalFrames);
  const right = new Float32Array(totalFrames);

  let lpL1 = 0;
  let lpL2 = 0;
  let hpL = 0;
  let lpR1 = 0;
  let lpR2 = 0;
  let hpR = 0;

  for (let i = 0; i < totalFrames; i++) {
    const t = i / SAMPLE_RATE;
    const slowMod = 0.88 + 0.12 * Math.sin(2 * Math.PI * (t / 15));

    const whiteL = rng() * 2 - 1;
    const whiteR = rng() * 2 - 1;

    // Two-stage lowpass (~1.8 kHz) + gentle highpass (~120 Hz) for cozy rain texture
    lpL1 += 0.18 * (whiteL - lpL1);
    lpL2 += 0.22 * (lpL1 - lpL2);
    hpL += 0.015 * (lpL2 - hpL);
    const rainL = lpL2 - hpL;

    lpR1 += 0.18 * (whiteR - lpR1);
    lpR2 += 0.22 * (lpR1 - lpR2);
    hpR += 0.015 * (lpR2 - hpR);
    const rainR = lpR2 - hpR;

    // Subtle soft droplet envelope
    const dropChance = rng();
    const drop = dropChance > 0.9994 ? (rng() * 0.18) : 0;

    left[i] = (rainL * 0.55 + drop * (rng() > 0.5 ? 1 : 0.4)) * slowMod;
    right[i] = (rainR * 0.55 + drop * (rng() > 0.5 ? 0.4 : 1)) * slowMod;
  }

  return { left, right };
}

function main() {
  // Raw durations include +4s tail so prepare-audio.mjs can fold a 4s equal-power crossfade
  const specs = [
    {
      name: 'music-1.wav',
      render: () =>
        renderChordTrack({
          durationSec: 52, // becomes L = 48s
          chordDurationSec: 4.0,
          chords: [
            [53, 57, 60, 64], // Fmaj7
            [50, 57, 60, 65], // Dm7
            [46, 53, 57, 62], // Bbmaj7
            [48, 55, 60, 62], // Cadd9
          ],
          harmonicWeights: [1.0, 0.28, 0.09],
          tremoloHz: 0.4,
          tremoloDepth: 0.05,
          arpeggioOffsetSec: 0.04,
          seed: 10101,
        }),
    },
    {
      name: 'music-2.wav',
      render: () =>
        renderChordTrack({
          durationSec: 56, // becomes L = 52s
          chordDurationSec: 4.0,
          chords: [
            [57, 60, 64, 67], // Am7 (higher register, clearly distinct)
            [55, 62, 65, 69], // Gm9
            [53, 60, 64, 69], // Fmaj9
            [52, 59, 64, 67], // Em7
          ],
          harmonicWeights: [1.0, 0.12, 0.22, 0.06],
          tremoloHz: 2.6,
          tremoloDepth: 0.25,
          arpeggioOffsetSec: 0.02,
          seed: 20202,
        }),
    },
    {
      name: 'music-3.wav',
      render: () =>
        renderChordTrack({
          durationSec: 50, // becomes L = 46s
          chordDurationSec: 3.5,
          chords: [
            [46, 53, 58, 62, 65], // Bbmaj7 arpeggiated
            [48, 55, 60, 64, 67], // C6
            [50, 57, 62, 65, 69], // Dm7
            [45, 52, 57, 60, 64], // Am7
          ],
          harmonicWeights: [0.85, 0.42, 0.16, 0.08],
          tremoloHz: 0.9,
          tremoloDepth: 0.1,
          arpeggioOffsetSec: 0.24,
          seed: 30303,
        }),
    },
    {
      name: 'pad.wav',
      render: () => renderPad(44, 40404), // becomes L = 40s
    },
    {
      name: 'ambience.wav',
      render: () => renderRainAmbience(64, 50505), // becomes L = 60s
    },
  ];

  for (const spec of specs) {
    const { left, right } = spec.render();
    const outPath = path.join(RAW_DIR, spec.name);
    writeStereoWav(outPath, left, right, SAMPLE_RATE);
    console.log(`Generated ${path.relative(process.cwd(), outPath)}`);
  }
}

main();
