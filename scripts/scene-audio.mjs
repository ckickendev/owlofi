import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PROJECT_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
);
/** Real recordings, never committed and never shipped as they are. */
export const SOURCE_DIR = path.join(PROJECT_ROOT, 'audio-source');
/** Generated stand-ins, used only while a real file is missing. */
export const RAW_DIR = path.join(PROJECT_ROOT, 'scripts', 'raw');
export const ASSETS_AUDIO_DIR = path.join(PROJECT_ROOT, 'assets', 'audio');
export const MANIFEST_PATH = path.join(ASSETS_AUDIO_DIR, 'manifest.json');

/**
 * One loudness per role, so no track and no window is louder than another.
 * maxPeak leaves room for the three layers to add up.
 */
export const ROLES = {
  music: { maxLoopSec: 120, targetLufs: -17, maxPeak: 0.8 },
  pad: { maxLoopSec: 90, targetLufs: -19, maxPeak: 0.8 },
  ambience: { maxLoopSec: 65, targetLufs: -17.5, maxPeak: 0.8 },
};

const PLACEHOLDER_NAMES = {
  'rain-window': {
    'music-1': 'Window Piano',
    'music-2': 'Late Rhodes',
    'music-3': 'Midnight Pluck',
    pad: 'Warm Window Pad',
    ambience: 'Rain on Glass',
  },
  'last-train': {
    'music-1': 'Empty Carriage',
    'music-2': 'Window Seat',
    'music-3': 'Two Stops Left',
    pad: 'Long Tunnel Pad',
    ambience: 'Night Rails',
  },
  campfire: {
    'music-1': 'Low Embers',
    'music-2': 'Pine Clearing',
    'music-3': 'Last Log',
    pad: 'Forest Floor Pad',
    ambience: 'Small Fire',
  },
  'city-2am': {
    'music-1': 'Side Street',
    'music-2': 'Corner Booth',
    'music-3': 'Last Call',
    pad: 'Neon Haze Pad',
    ambience: 'Streets Far Below',
  },
};

/** Every file the app needs: 4 windows with 3 tracks, a pad and an ambience. */
export const SLOTS = Object.entries(PLACEHOLDER_NAMES).flatMap(
  ([sceneId, names]) =>
    Object.entries(names).map(([slot, name]) => ({
      id: `${sceneId}-${slot}`,
      sceneId,
      slot,
      role: slot.startsWith('music') ? 'music' : slot,
      placeholderName: `${name} (Placeholder)`,
      file: `${sceneId}/${slot}.m4a`,
    }))
);
