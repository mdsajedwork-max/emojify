# Logo bot expressions

One file per expression. The file name is its name (`sleepy.ts` → `"sleepy"`).

```ts
import { SQUINT, type Expression } from '../pose';

export default {
	keys: [
		[0, {}],                       // start at rest
		[0.3, { hop: 0.2, ...SQUINT }], // at 0.3 s: what changes (see Pose in ../pose.ts)
		[1.2, {}]                      // back to rest at the end
	]
} satisfies Expression;
```

- Times are seconds; between keys the bot eases, and springs add a little follow-through.
- `random: false` keeps it out of the random pick on page loads (it can still be played by name).
- A spin: go to `turn: 6.28` (one full turn) and keep it to the last key; the bot drops the whole turn at the end instead of spinning back.
- `thinking.ts` is special: it loops while AI works, so its first and last keys match.
- `fx: [[start, "name", duration]]`: effects drawn around the bot, one Svelte file each in `../fx` (beam, aura, armour...). Props `dur` and `dir` (1 = facing right).
- `reference: true`: a famous movie / anime move. Played only by the idle bot (after 7 s without input it comes out of
  the top bar at a bottom corner, does the move there, and flies back), never on page loads.
