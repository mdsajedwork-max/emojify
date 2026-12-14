// The logo bot's expression library: every file in ./expressions is one expression, named by its file name
// (expressions/wink.ts -> "wink"). Add a file and it's in: Mascot plays it by name. Page loads pick a random everyday
// one (MOODS); the idle bot picks a random reference move (REFERENCES). See expressions/README.md.
import type { Component } from 'svelte';
import type { Expression, Key } from './pose';

const files = import.meta.glob<{ default: Expression }>('./expressions/*.ts', { eager: true });
const all = Object.entries(files).map(([path, m]) => [path.slice(path.lastIndexOf('/') + 1, -3), m.default] as const);

export const EXPRESSIONS: Record<string, Key[]> = Object.fromEntries(all.map(([n, e]) => [n, e.keys]));
/** Everyday expressions a page load may pick at random. */
export const MOODS: string[] = all.filter(([, e]) => !e.reference && e.random !== false).map(([n]) => n);
/** Famous movie / anime moves, for the idle bot. */
export const REFERENCES: string[] = all.filter(([, e]) => e.reference).map(([n]) => n);
/** Effects (beams, auras, armour...): every file in ./fx, by file name. Props: dur (s), dir (1 = facing right). */
export const FX: Record<string, Component<{ dur: number; dir: 1 | -1 }>> = Object.fromEntries(
	Object.entries(import.meta.glob<{ default: Component<{ dur: number; dir: 1 | -1 }> }>('./fx/*.svelte', { eager: true })).map(([p, m]) => [
		p.slice(p.lastIndexOf('/') + 1, -7),
		m.default
	])
);
export const fxOf = (name: string) => all.find(([n]) => n === name)?.[1].fx ?? [];
/** How long an expression runs, in seconds. */
export const durationOf = (name: string) => EXPRESSIONS[name]?.at(-1)?.[0] ?? 0;
