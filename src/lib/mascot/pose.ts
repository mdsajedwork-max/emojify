// The logo bot's pose: every expression is keyframes of these numbers. REST is the friendly default; a key only lists
// what it changes, the rest stays at REST.
export type Pose = {
	sx: number; sy: number; sz: number; // whole-body squash / stretch / puff (from the floor up)
	bend: number; jig: number; // lean the top sideways; wobble
	hop: number; turn: number; tilt: number; // jump, turn (y), tilt (z)
	stick: number; // clapper stick opening (rad)
	eyeL: number; eyeR: number; eyes: number; // eye height (blink 0.08 .. wide), and overall eye size
	gx: number; gy: number; // gaze
	mx: number; my: number; // mouth width / opening
	glow: number; // antenna bulb glow (and the armour's eye slits)
	green: number; // 0..1: turns the bot green (Hulk)
	frown: number; // slants the eyes into a scowl (angry); a negative my flips the smile into a frown
	alien: number; // 0..1: a one-eyed alien shell pops on over the head (props only)
	watch: number; // > 0.5: a hero watch on the clapper stick (props only)
	suit: number; // 0..1: armour flies in piece by piece (src/lib/mascot/props.glb; Mascot `props` only)
	hammer: number; // > 0.5: a hammer lies on the clapper stick, so opening / closing it swings the hammer (props only)
};
export const REST: Pose = { sx: 1, sy: 1, sz: 1, bend: 0, jig: 0, hop: 0, turn: 0, tilt: 0, stick: 0.28, eyeL: 1, eyeR: 1, eyes: 1, gx: 0, gy: 0, mx: 1, my: 1, glow: 0, green: 0, frown: 0, alien: 0, watch: 0, suit: 0, hammer: 0 };
/** [seconds, pose changes]. Start with [0, {}] and end with a key back at {} (or, for a loop, the first key again). */
export type Key = [number, Partial<Pose>];
export const SQUINT = { eyeL: 0.32, eyeR: 0.32 };

/** One expression file in ./expressions. `random: false` keeps it out of the random pick on page loads. `reference: true`
 *  (a famous movie / anime move): played only by the idle bot, which comes out of the top bar after 7 s without input. */
export type Expression = {
	keys: Key[];
	random?: boolean;
	reference?: boolean;
	/** Effects drawn around the bot (files in ../fx): [start s, fx name, duration s]. Idle bot only. */
	fx?: [number, string, number][];
};
