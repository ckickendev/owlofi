import manifestData from '../../assets/audio/manifest.json';
import type { AudioAssetSpec, LayerName, SceneId, SceneSpec } from '../audio/types';
import { SCENE_INFO } from './sceneInfo';

interface RawManifestEntry {
  id: string;
  sceneId: string;
  role: string;
  name: string;
  file: string;
  loopLengthSec: number;
  loopStartSec: number;
  loopEndSec: number;
  source: string;
  license: string;
}

const ASSET_MODULES: Readonly<Record<string, number>> = {
  'rain-window-music-1': require('../../assets/audio/rain-window/music-1.m4a'),
  'rain-window-music-2': require('../../assets/audio/rain-window/music-2.m4a'),
  'rain-window-music-3': require('../../assets/audio/rain-window/music-3.m4a'),
  'rain-window-pad': require('../../assets/audio/rain-window/pad.m4a'),
  'rain-window-ambience': require('../../assets/audio/rain-window/ambience.m4a'),
  'last-train-music-1': require('../../assets/audio/last-train/music-1.m4a'),
  'last-train-music-2': require('../../assets/audio/last-train/music-2.m4a'),
  'last-train-music-3': require('../../assets/audio/last-train/music-3.m4a'),
  'last-train-pad': require('../../assets/audio/last-train/pad.m4a'),
  'last-train-ambience': require('../../assets/audio/last-train/ambience.m4a'),
  'campfire-music-1': require('../../assets/audio/campfire/music-1.m4a'),
  'campfire-music-2': require('../../assets/audio/campfire/music-2.m4a'),
  'campfire-music-3': require('../../assets/audio/campfire/music-3.m4a'),
  'campfire-pad': require('../../assets/audio/campfire/pad.m4a'),
  'campfire-ambience': require('../../assets/audio/campfire/ambience.m4a'),
  'city-2am-music-1': require('../../assets/audio/city-2am/music-1.m4a'),
  'city-2am-music-2': require('../../assets/audio/city-2am/music-2.m4a'),
  'city-2am-music-3': require('../../assets/audio/city-2am/music-3.m4a'),
  'city-2am-pad': require('../../assets/audio/city-2am/pad.m4a'),
  'city-2am-ambience': require('../../assets/audio/city-2am/ambience.m4a'),
};

function isSceneId(value: string): value is SceneId {
  return value in SCENE_INFO;
}

function isLayerName(value: string): value is LayerName {
  return value === 'music' || value === 'pad' || value === 'ambience';
}

function loadScenesFromManifest(): Map<SceneId, SceneSpec> {
  const byScene = new Map<
    SceneId,
    { music: AudioAssetSpec[]; pad?: AudioAssetSpec; ambience?: AudioAssetSpec }
  >();

  for (const raw of manifestData.files as RawManifestEntry[]) {
    if (!isSceneId(raw.sceneId) || !isLayerName(raw.role)) {
      continue;
    }
    const assetModule = ASSET_MODULES[raw.id];
    if (assetModule === undefined) {
      continue;
    }

    const spec: AudioAssetSpec = {
      id: raw.id,
      sceneId: raw.sceneId,
      role: raw.role,
      name: raw.name,
      file: raw.file,
      loopLengthSec: raw.loopLengthSec,
      loopStartSec: raw.loopStartSec,
      loopEndSec: raw.loopEndSec,
      source: raw.source,
      license: raw.license,
      assetModule,
    };

    const bucket = byScene.get(raw.sceneId) ?? { music: [] };
    if (raw.role === 'music') {
      bucket.music.push(spec);
    } else if (raw.role === 'pad') {
      bucket.pad = spec;
    } else {
      bucket.ambience = spec;
    }
    byScene.set(raw.sceneId, bucket);
  }

  const scenes = new Map<SceneId, SceneSpec>();
  for (const [sceneId, bucket] of byScene.entries()) {
    if (bucket.music.length > 0 && bucket.pad && bucket.ambience) {
      scenes.set(sceneId, {
        id: sceneId,
        name: SCENE_INFO[sceneId].name,
        music: bucket.music,
        pad: bucket.pad,
        ambience: bucket.ambience,
      });
    }
  }

  return scenes;
}

const SCENES = loadScenesFromManifest();

export function getSceneById(id: SceneId): SceneSpec {
  const scene = SCENES.get(id);
  if (!scene) {
    throw new Error(`Scene "${id}" is not available in audio manifest.`);
  }
  return scene;
}

/** False while a window has art but no sound files yet. */
export function isSceneReady(id: SceneId): boolean {
  return SCENES.has(id);
}

export function getAvailableScenes(): SceneSpec[] {
  return Array.from(SCENES.values());
}
