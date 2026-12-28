export const SCENES = ['hero', 'count', 'goat', 'themes', 'tree', 'globe', 'gifts', 'greet', 'finale'] as const;
export type Tab = (typeof SCENES)[number];
export type Scene = Tab | 'letter';
export type Phase = Scene | 'intro' | 'flight' | 'show';
