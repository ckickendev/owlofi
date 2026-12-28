/** Small seeded generator, so the art is identical on every launch. */
export function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** Darkness laid over the whole window as Drift moves on. */
export function sceneDarkness(progress: number): number {
  return 0.55 * Math.max(0, Math.min(1, progress));
}

/** 0.22 is relaxed and awake; 1 is fully closed. */
export function eyelidClosed(progress: number): number {
  return Math.min(1, 0.22 + Math.max(0, progress) * 1.05);
}

/** All windows share this portrait frame; the sill is at y = 400. */
const FRAME = { x: 340, y: 0, width: 360, height: 460 };
export const VIEW_BOX = `${FRAME.x} ${FRAME.y} ${FRAME.width} ${FRAME.height}`;

export interface SceneFit {
  scale: number;
  /** Where scene x = 0 and y = 0 land inside the view. */
  left: number;
  top: number;
}

/** Same placement as preserveAspectRatio="xMidYMax slice". */
export function fitScene(width: number, height: number): SceneFit {
  const scale = Math.max(width / FRAME.width, height / FRAME.height);
  return {
    scale,
    left: (width - FRAME.width * scale) / 2 - FRAME.x * scale,
    top: height - (FRAME.y + FRAME.height) * scale,
  };
}

/** Lights go out one by one; each has its own moment in the Drift. */
export function lightOpacity(
  progress: number,
  offAt: number,
  lit: number
): number {
  return progress > offAt ? 0.05 : lit;
}
