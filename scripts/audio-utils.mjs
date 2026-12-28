import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const SAMPLE_RATE = 48000;
export const CHANNELS = 2;

export function findFfmpeg() {
  if (process.env.FFMPEG_PATH && fs.existsSync(process.env.FFMPEG_PATH)) {
    return process.env.FFMPEG_PATH;
  }

  const direct = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  if (direct.status === 0) {
    return 'ffmpeg';
  }

  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    const linkPath = path.join(
      process.env.LOCALAPPDATA,
      'Microsoft',
      'WinGet',
      'Links',
      'ffmpeg.exe'
    );
    if (fs.existsSync(linkPath)) {
      return linkPath;
    }

    const pkgRoot = path.join(
      process.env.LOCALAPPDATA,
      'Microsoft',
      'WinGet',
      'Packages'
    );
    if (fs.existsSync(pkgRoot)) {
      for (const entry of fs.readdirSync(pkgRoot)) {
        if (!entry.toLowerCase().includes('ffmpeg')) {
          continue;
        }
        const entryDir = path.join(pkgRoot, entry);
        for (const sub of fs.readdirSync(entryDir)) {
          const candidate = path.join(entryDir, sub, 'bin', 'ffmpeg.exe');
          if (fs.existsSync(candidate)) {
            return candidate;
          }
        }
      }
    }
  }

  throw new Error(
    'ffmpeg not found. Install ffmpeg (e.g. winget install Gyan.FFmpeg) or set FFMPEG_PATH.'
  );
}

/**
 * Write stereo float32 channels [-1, 1] to a 16-bit PCM WAV file.
 */
export function writeStereoWav(filePath, left, right, sampleRate = SAMPLE_RATE) {
  const numFrames = Math.min(left.length, right.length);
  const bytesPerSample = 2;
  const blockAlign = CHANNELS * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(CHANNELS, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * blockAlign, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(16, 34); // bits per sample
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    buffer.writeInt16LE(Math.round(l * 32767), offset);
    buffer.writeInt16LE(Math.round(r * 32767), offset + 2);
    offset += 4;
  }

  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, buffer);
}

/**
 * Decode any file ffmpeg can read to interleaved 48 kHz stereo floats.
 */
export function decodeStereo(ffmpegBin, filePath) {
  const result = spawnSync(
    ffmpegBin,
    // prettier-ignore
    ['-hide_banner', '-loglevel', 'error', '-i', filePath, '-vn', '-f', 'f32le',
      '-ar', String(SAMPLE_RATE), '-ac', String(CHANNELS), 'pipe:1'],
    { maxBuffer: 1024 * 1024 * 1024 }
  );
  if (result.status !== 0) {
    throw new Error(
      `ffmpeg could not read ${filePath}: ${result.error?.message ?? result.stderr?.toString('utf8')}`
    );
  }
  const raw = result.stdout;
  const floatCount = Math.floor(raw.byteLength / 4);
  return new Float32Array(
    raw.buffer.slice(raw.byteOffset, raw.byteOffset + floatCount * 4)
  );
}

/** Integrated loudness (EBU R128), close to how loud a file feels. */
export function measureLufs(ffmpegBin, filePath) {
  const result = spawnSync(
    ffmpegBin,
    // prettier-ignore
    ['-hide_banner', '-nostats', '-i', filePath, '-vn', '-af',
      'ebur128=framelog=quiet', '-f', 'null', '-'],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
  );
  const match = /Integrated loudness:\s+I:\s+(-?[\d.]+|-inf) LUFS/.exec(
    result.stderr ?? ''
  );
  if (result.status !== 0 || !match) {
    throw new Error(`ffmpeg could not measure the loudness of ${filePath}`);
  }
  return match[1] === '-inf' ? -Infinity : Number(match[1]);
}
