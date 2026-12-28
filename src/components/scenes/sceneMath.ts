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
