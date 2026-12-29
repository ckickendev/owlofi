import type { AudioBuffer, AudioContext } from 'react-native-audio-api';

/** One window's worth: music, pad and ambience. */
export const MAX_PARALLEL_DECODES = 3;

let running = 0;
const waiting: (() => void)[] = [];

/**
 * Decodes a file, or gives null when nobody wants it any more.
 *
 * A running decode cannot be cancelled and holds the whole file in memory, so
 * changing windows quickly would otherwise pile them up. Here abandoned files
 * that are still waiting are never decoded at all.
 */
export async function decodeAsset(
  context: AudioContext,
  assetModule: number,
  isWanted: () => boolean
): Promise<AudioBuffer | null> {
  if (running >= MAX_PARALLEL_DECODES) {
    await new Promise<void>((resolve) => waiting.push(resolve));
  } else {
    running += 1;
  }
  try {
    if (!isWanted()) {
      return null;
    }
    const buffer = await context.decodeAudioData(assetModule);
    return isWanted() ? buffer : null;
  } finally {
    const next = waiting.shift();
    if (next) {
      next(); // Hands over the slot
    } else {
      running -= 1;
    }
  }
}
