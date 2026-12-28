import type { EngineState, PlaybackMode, SceneId } from '../audio/types';
import { SCENE_INFO } from '../scenes/sceneInfo';
import { strings } from '../strings';

export interface PlayerView {
  state: EngineState;
  mode: PlaybackMode;
  sceneId: SceneId;
  driftProgress: number;
  errorMessage: string | null;
}

export function isSessionOpen(state: EngineState): boolean {
  return state !== 'idle' && state !== 'error';
}

/** The engine keeps the last mode after stopping; only a live session sleeps. */
export function isSleeping({ state, mode }: PlayerView): boolean {
  return mode === 'sleep' && isSessionOpen(state);
}

/** A layer failed to reload after "Back to music" and can be tried again. */
export function canRetryMusic(view: PlayerView): boolean {
  return (
    view.state === 'playing' &&
    view.mode === 'chill' &&
    view.errorMessage !== null
  );
}

/** One calm line about what is going on. Problems always say what to do. */
export function describeStatus(view: PlayerView): string {
  const text = strings.player.status;
  if (view.state !== 'playing') {
    return text[view.state];
  }
  if (canRetryMusic(view)) {
    return text.musicMissing;
  }
  if (view.mode === 'chill') {
    return text.chill;
  }
  if (view.driftProgress < 0.4) {
    return text.thinning;
  }
  if (view.driftProgress < 0.7) {
    return text.warmth;
  }
  return view.driftProgress < 1
    ? text.warmthFading
    : text.outside(SCENE_INFO[view.sceneId].outside);
}
