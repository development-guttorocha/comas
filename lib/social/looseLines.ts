/** Recuo de cada linha fora do prumo, em corpos: entra, volta, entra mais. */
const STAGGER = [0, 1.15, 0.35, 1.6, 0.1, 1.3, 0.55];
export const staggerEm = (amount: number | undefined, i: number): number => (amount ? (STAGGER[i % STAGGER.length]! * amount) / 100 : 0);
