import path from 'node:path';
import { SAMPLE_RATE, writeStereoWav } from './audio-utils.mjs';
import {
  renderCityAmbience,
  renderFireAmbience,
  renderTrainAmbience,
} from './placeholder-ambience.mjs';
import { mulberry32 } from './random.mjs';
import { RAW_DIR } from './scene-audio.mjs';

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
 * Synthesize a sustained warm pad with slow breath swells.
 */
function renderPad(durationSec, seed, notes) {
  const rng = mulberry32(seed);
  const totalFrames = Math.round(durationSec * SAMPLE_RATE);
  const left = new Float32Array(totalFrames);
  const right = new Float32Array(totalFrames);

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

// Raw files carry a 4 s tail, which prepare-audio.mjs folds into the start.
const TAIL_SEC = 4;

/** Same key within a window, as MUSIC-BRIEF.md asks. */
function track(loopSec, chordDurationSec, chords, tone) {
  return () =>
    renderChordTrack({
      durationSec: loopSec + TAIL_SEC,
      chordDurationSec,
      chords,
      ...tone,
    });
}

const PLACEHOLDERS = {
  'rain-window': {
    'music-1': track(
      48,
      4,
      [
        [53, 57, 60, 64], // Fmaj7
        [50, 57, 60, 65], // Dm7
        [46, 53, 57, 62], // Bbmaj7
        [48, 55, 60, 62], // Cadd9
      ],
      { harmonicWeights: [1.0, 0.28, 0.09], tremoloHz: 0.4, tremoloDepth: 0.05, arpeggioOffsetSec: 0.04, seed: 10101 }
    ),
    'music-2': track(
      52,
      4,
      [
        [57, 60, 64, 67], // Am7
        [55, 62, 65, 69], // Gm9
        [53, 60, 64, 69], // Fmaj9
        [52, 59, 64, 67], // Em7
      ],
      { harmonicWeights: [1.0, 0.12, 0.22, 0.06], tremoloHz: 2.6, tremoloDepth: 0.25, arpeggioOffsetSec: 0.02, seed: 20202 }
    ),
    'music-3': track(
      46,
      3.5,
      [
        [46, 53, 58, 62, 65], // Bbmaj7
        [48, 55, 60, 64, 67], // C6
        [50, 57, 62, 65, 69], // Dm7
        [45, 52, 57, 60, 64], // Am7
      ],
      { harmonicWeights: [0.85, 0.42, 0.16, 0.08], tremoloHz: 0.9, tremoloDepth: 0.1, arpeggioOffsetSec: 0.24, seed: 30303 }
    ),
    pad: () => renderPad(40 + TAIL_SEC, 40404, [41, 48, 55, 57, 64]), // Fmaj9
    ambience: () => renderRainAmbience(60 + TAIL_SEC, 50505),
  },
  'last-train': {
    'music-1': track(
      48,
      4,
      [
        [50, 57, 60, 65], // Dm7
        [46, 53, 57, 62], // Bbmaj7
        [53, 57, 60, 67], // Fadd9
        [48, 55, 60, 64], // C
      ],
      { harmonicWeights: [1.0, 0.45, 0.2, 0.1], tremoloHz: 0.5, tremoloDepth: 0.06, arpeggioOffsetSec: 0.3, seed: 11111 }
    ),
    'music-2': track(
      56,
      3.5,
      [
        [43, 50, 58, 62, 65], // Gm7
        [50, 57, 60, 65, 69], // Dm7
        [46, 53, 58, 62, 65], // Bb
        [45, 52, 57, 60, 67], // Am7
      ],
      { harmonicWeights: [1.0, 0.36, 0.24, 0.07], tremoloHz: 1.4, tremoloDepth: 0.12, arpeggioOffsetSec: 0.18, seed: 12121 }
    ),
    'music-3': track(
      48,
      6,
      [
        [50, 57, 64, 65], // Dm9
        [55, 58, 62, 69], // Gm9
      ],
      { harmonicWeights: [1.0, 0.3, 0.12], tremoloHz: 0.3, tremoloDepth: 0.08, arpeggioOffsetSec: 0.5, seed: 13131 }
    ),
    pad: () => renderPad(40 + TAIL_SEC, 14141, [38, 45, 53, 57, 60]), // Dm7
    ambience: () => renderTrainAmbience(60 + TAIL_SEC, 15151),
  },
  campfire: {
    'music-1': track(
      48,
      4,
      [
        [43, 55, 59, 62], // G
        [52, 55, 59, 62], // Em7
        [48, 55, 59, 64], // Cmaj7
        [50, 57, 62, 64], // Dadd9
      ],
      { harmonicWeights: [1.0, 0.5, 0.26, 0.12], tremoloHz: 0.4, tremoloDepth: 0.04, arpeggioOffsetSec: 0.22, seed: 21111 }
    ),
    'music-2': track(
      48,
      6,
      [
        [48, 55, 59, 64, 67], // Cmaj7
        [43, 50, 59, 62, 69], // Gadd9
      ],
      { harmonicWeights: [1.0, 0.22, 0.1], tremoloHz: 0.25, tremoloDepth: 0.1, arpeggioOffsetSec: 0.08, seed: 22121 }
    ),
    'music-3': track(
      56,
      3.5,
      [
        [52, 59, 62, 67], // Em7
        [45, 57, 60, 64], // Am
        [50, 57, 60, 66], // D7
        [43, 55, 59, 66], // Gmaj7
      ],
      { harmonicWeights: [0.9, 0.4, 0.3, 0.1], tremoloHz: 0.7, tremoloDepth: 0.06, arpeggioOffsetSec: 0.36, seed: 23131 }
    ),
    pad: () => renderPad(40 + TAIL_SEC, 24141, [43, 50, 55, 59, 62]), // G
    ambience: () => renderFireAmbience(60 + TAIL_SEC, 25151),
  },
  'city-2am': {
    'music-1': track(
      48,
      4,
      [
        [48, 55, 58, 63], // Cm7
        [53, 56, 60, 63], // Fm7
        [44, 55, 60, 63], // Abmaj7
        [43, 53, 58, 62], // Gm7
      ],
      { harmonicWeights: [1.0, 0.1, 0.26, 0.05], tremoloHz: 3.0, tremoloDepth: 0.22, arpeggioOffsetSec: 0.03, seed: 31111 }
    ),
    'music-2': track(
      56,
      3.5,
      [
        [48, 58, 62, 63, 67], // Cm9
        [44, 55, 60, 63, 70], // Abmaj9
        [51, 58, 62, 65, 67], // Ebmaj9
        [46, 56, 60, 62, 65], // Bb9
      ],
      { harmonicWeights: [1.0, 0.14, 0.2, 0.08], tremoloHz: 2.2, tremoloDepth: 0.18, arpeggioOffsetSec: 0.12, seed: 32121 }
    ),
    'music-3': track(
      48,
      6,
      [
        [41, 56, 60, 63, 67], // Fm9
        [48, 55, 58, 63, 65], // Cm11
      ],
      { harmonicWeights: [1.0, 0.18, 0.14], tremoloHz: 1.1, tremoloDepth: 0.15, arpeggioOffsetSec: 0.28, seed: 33131 }
    ),
    pad: () => renderPad(40 + TAIL_SEC, 34141, [36, 48, 55, 58, 63]), // Cm7
    ambience: () => renderCityAmbience(60 + TAIL_SEC, 35151),
  },
};

function main() {
  for (const [sceneId, slots] of Object.entries(PLACEHOLDERS)) {
    for (const [slot, render] of Object.entries(slots)) {
      const { left, right } = render();
      const outPath = path.join(RAW_DIR, sceneId, `${slot}.wav`);
      writeStereoWav(outPath, left, right, SAMPLE_RATE);
      console.log(`Generated ${path.relative(process.cwd(), outPath)}`);
    }
  }
}

main();
