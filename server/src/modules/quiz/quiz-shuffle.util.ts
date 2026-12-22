/**
 * Returns a new array shuffled via unbiased Fisher-Yates without mutating input.
 */
export function shuffleArray<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Generates a random permutation of [0, 1, 2, 3] for option shuffling.
 */
export function generateOptionOrder(rng: () => number = Math.random): number[] {
  return shuffleArray([0, 1, 2, 3], rng);
}
