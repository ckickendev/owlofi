import type { SceneId } from '../audio/types';

export interface SceneInfo {
  id: SceneId;
  name: string;
  caption: string;
  /** What is left at the end of Drift, as in "Only the rain now". */
  outside: string;
}

export const SCENE_INFO: Readonly<Record<SceneId, SceneInfo>> = {
  'rain-window': {
    id: 'rain-window',
    name: 'Rain on the Window',
    caption: 'Soft piano and a desk lamp',
    outside: 'rain',
  },
  'last-train': {
    id: 'last-train',
    name: 'Last Train',
    caption: 'Slow guitar and steady rails',
    outside: 'rails',
  },
  campfire: {
    id: 'campfire',
    name: 'Campfire',
    caption: 'Warm strings and a low fire',
    outside: 'fire',
  },
  'city-2am': {
    id: 'city-2am',
    name: 'City at 2 AM',
    caption: 'Slow jazz and far-off streets',
    outside: 'city',
  },
};

export const SCENE_IDS: readonly SceneId[] = [
  'rain-window',
  'last-train',
  'campfire',
  'city-2am',
];

/** The window from last time comes first, the rest keep their order. */
export function orderScenes(lastSceneId: SceneId | null): SceneInfo[] {
  const rest = SCENE_IDS.filter((id) => id !== lastSceneId);
  return (lastSceneId ? [lastSceneId, ...rest] : rest).map(
    (id) => SCENE_INFO[id]
  );
}
