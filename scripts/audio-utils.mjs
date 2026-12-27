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
 * Read a 16-bit stereo PCM WAV file into Float32Array channels.
 */
export function readStereoWav(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error(`Not a valid WAV file: ${filePath}`);
  }

  let sampleRate = SAMPLE_RATE;
  let channels = CHANNELS;
  let bitsPerSample = 16;
  let dataOffset = -1;
  let dataSize = 0;

  let pos = 12;
  while (pos + 8 <= buf.length) {
    const chunkId = buf.toString('ascii', pos, pos + 4);
    const chunkSize = buf.readUInt32LE(pos + 4);
    if (chunkId === 'fmt ') {
      channels = buf.readUInt16LE(pos + 10);
      sampleRate = buf.readUInt32LE(pos + 12);
      bitsPerSample = buf.readUInt16LE(pos + 22);
    } else if (chunkId === 'data') {
      dataOffset = pos + 8;
      dataSize = chunkSize;
      break;
    }
    pos += 8 + chunkSize + (chunkSize % 2);
  }

  if (dataOffset < 0 || bitsPerSample !== 16 || channels !== 2) {
    throw new Error(
      `Unsupported WAV format in ${filePath} (expected 16-bit stereo PCM)`
    );
  }

  const numFrames = Math.floor(dataSize / 4);
  const left = new Float32Array(numFrames);
  const right = new Float32Array(numFrames);

  let offset = dataOffset;
  for (let i = 0; i < numFrames; i++) {
    left[i] = buf.readInt16LE(offset) / 32768;
    right[i] = buf.readInt16LE(offset + 2) / 32768;
    offset += 4;
  }

  return { left, right, sampleRate, numFrames };
}
