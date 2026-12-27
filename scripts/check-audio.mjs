import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHANNELS, SAMPLE_RATE, findFfmpeg } from './audio-utils.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const ASSETS_AUDIO_DIR = path.join(PROJECT_ROOT, 'assets', 'audio');
const MANIFEST_PATH = path.join(ASSETS_AUDIO_DIR, 'manifest.json');

const MAX_LOOP_SEC_BY_ROLE = {
  music: 120,
  pad: 90,
  ambience: 65,
};

const MAX_PEAK = 1.0;
const MAX_SEAM_SAMPLE_JUMP = 0.08;
const MAX_SEAM_RMS_RATIO = 1.45;

function decodeToFloat32Stereo(ffmpegBin, filePath) {
  const result = spawnSync(
    ffmpegBin,
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      filePath,
      '-f',
      'f32le',
      '-acodec',
      'pcm_f32le',
      '-ar',
      String(SAMPLE_RATE),
      '-ac',
      String(CHANNELS),
      'pipe:1',
    ],
    { maxBuffer: 256 * 1024 * 1024 }
  );

  if (result.status !== 0) {
    throw new Error(`ffmpeg decode failed for ${filePath}: ${result.stderr?.toString('utf8')}`);
  }

  const raw = result.stdout;
  const floatCount = Math.floor(raw.byteLength / 4);
  const aligned = raw.buffer.slice(raw.byteOffset, raw.byteOffset + floatCount * 4);
  return new Float32Array(aligned);
}

function windowRms(interleaved, startFrame, frameCount) {
  let sumSq = 0;
  const end = startFrame + frameCount;
  for (let f = startFrame; f < end; f++) {
    const l = interleaved[f * 2];
    const r = interleaved[f * 2 + 1];
    sumSq += l * l + r * r;
  }
  return Math.sqrt(sumSq / (2 * frameCount));
}

function validateEntry(ffmpegBin, entry) {
  const errors = [];

  const requiredStrings = ['id', 'sceneId', 'role', 'name', 'file', 'source', 'license'];
  for (const key of requiredStrings) {
    if (typeof entry[key] !== 'string' || entry[key].trim().length === 0) {
      errors.push(`Missing or empty "${key}"`);
    }
  }

  if (typeof entry.loopLengthSec !== 'number' || entry.loopLengthSec <= 0) {
    errors.push('Missing or invalid "loopLengthSec"');
  }

  const maxAllowed = MAX_LOOP_SEC_BY_ROLE[entry.role];
  if (!maxAllowed) {
    errors.push(`Unknown role "${entry.role}"`);
  } else if (entry.loopLengthSec > maxAllowed) {
    errors.push(
      `loopLengthSec ${entry.loopLengthSec}s exceeds max ${maxAllowed}s for role "${entry.role}"`
    );
  }

  const filePath = path.join(ASSETS_AUDIO_DIR, entry.file ?? '');
  if (!fs.existsSync(filePath)) {
    errors.push(`Audio file does not exist: ${entry.file}`);
    return errors;
  }

  const interleaved = decodeToFloat32Stereo(ffmpegBin, filePath);
  const totalFrames = Math.floor(interleaved.length / CHANNELS);
  const durationSec = totalFrames / SAMPLE_RATE;

  const loopStart = entry.loopStartSec ?? 1;
  const loopEnd = entry.loopEndSec ?? loopStart + entry.loopLengthSec;

  if (durationSec < loopEnd + 0.5) {
    errors.push(
      `Decoded duration ${durationSec.toFixed(2)}s is shorter than loopEnd+0.5s (${(loopEnd + 0.5).toFixed(2)}s)`
    );
    return errors;
  }

  let peak = 0;
  for (let i = 0; i < interleaved.length; i++) {
    const a = Math.abs(interleaved[i]);
    if (a > peak) peak = a;
  }
  if (peak > MAX_PEAK) {
    errors.push(`Peak ${peak.toFixed(4)} exceeds ${MAX_PEAK}`);
  }

  // Check loop seam continuity between frame right before loopEnd and frame at loopStart
  const startFrame = Math.round(loopStart * SAMPLE_RATE);
  const endFrame = Math.round(loopEnd * SAMPLE_RATE);
  const jumpL = Math.abs(interleaved[(endFrame - 1) * 2] - interleaved[startFrame * 2]);
  const jumpR = Math.abs(
    interleaved[(endFrame - 1) * 2 + 1] - interleaved[startFrame * 2 + 1]
  );
  const maxJump = Math.max(jumpL, jumpR);

  if (maxJump > MAX_SEAM_SAMPLE_JUMP) {
    errors.push(
      `Loop seam sample jump ${maxJump.toFixed(4)} exceeds threshold ${MAX_SEAM_SAMPLE_JUMP}`
    );
  }

  const win = Math.round(0.05 * SAMPLE_RATE); // 50ms RMS window
  const rmsBeforeEnd = windowRms(interleaved, endFrame - win, win);
  const rmsAtStart = windowRms(interleaved, startFrame, win);
  const louder = Math.max(rmsBeforeEnd, rmsAtStart);
  const quieter = Math.max(1e-5, Math.min(rmsBeforeEnd, rmsAtStart));
  const rmsRatio = louder / quieter;

  if (louder > 0.01 && rmsRatio > MAX_SEAM_RMS_RATIO) {
    errors.push(
      `Loop seam 50ms RMS jump ratio ${rmsRatio.toFixed(2)} exceeds ${MAX_SEAM_RMS_RATIO}`
    );
  }

  if (errors.length === 0) {
    console.log(
      `OK ${entry.id}: dur=${durationSec.toFixed(2)}s L=${entry.loopLengthSec}s peak=${peak.toFixed(3)} seamJump=${maxJump.toFixed(4)} rmsRatio=${rmsRatio.toFixed(2)}`
    );
  }

  return errors;
}

function main() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    console.error(`Manifest not found at ${MANIFEST_PATH}`);
    process.exit(1);
  }

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  if (!Array.isArray(manifest.files) || manifest.files.length === 0) {
    console.error('Manifest contains no files.');
    process.exit(1);
  }

  const ffmpegBin = findFfmpeg();
  let failureCount = 0;

  for (const entry of manifest.files) {
    const errors = validateEntry(ffmpegBin, entry);
    if (errors.length > 0) {
      failureCount++;
      console.error(`FAIL ${entry.id ?? '(unknown)'}:`);
      for (const err of errors) {
        console.error(`  - ${err}`);
      }
    }
  }

  if (failureCount > 0) {
    console.error(`\nAudio check failed (${failureCount} file(s) with errors).`);
    process.exit(1);
  }

  console.log(`\nAudio check passed (${manifest.files.length} file(s)).`);
}

main();
