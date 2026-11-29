/* One clock for the whole instrument; every ambient motion is a harmonic of this breath. */
export const BREATH_MS = 9200;
export const TAU = Math.PI * 2;
export const tempo = (time, beats = 1) => time / (BREATH_MS * beats) * TAU;
