import type { Mood } from '../config/themes';

export type Flat = Record<keyof Mood, number[]>;
export const flat = (m: Mood): Flat => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, [...(v as number[])]])) as Flat;
export function mix(a: Flat, b: Flat, k: number, out: Flat) { for (const key of Object.keys(out) as (keyof Mood)[]) for (let i = 0; i < out[key].length; i++) out[key][i] = a[key][i] + (b[key][i] - a[key][i]) * k; }
