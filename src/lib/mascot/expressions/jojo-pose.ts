// A JoJo pose: an over-the-top twisted tilt held in a freeze, with a narrow stare.
import type { Expression } from '../pose';

export default {
	reference: true,
	fx: [[0.2, 'menace', 2.2]],
	keys: [
		[0, {}],
		[0.25, { turn: 0.6, tilt: 0.35, bend: 0.4, sx: 0.95, sy: 1.08, eyeL: 0.5, eyeR: 0.5, gx: -0.8, mx: 0.8, my: 0.6, stick: 0.9 }],
		[1.2, { turn: 0.6, tilt: 0.37, bend: 0.42, sx: 0.95, sy: 1.08, eyeL: 0.5, eyeR: 0.5, gx: -0.8, mx: 0.8, my: 0.6, stick: 0.9, glow: 0.5 }],
		[1.4, { turn: -0.5, tilt: -0.3, bend: -0.4, sx: 0.95, sy: 1.08, eyeL: 0.5, eyeR: 0.5, gx: 0.8, mx: 0.8, my: 0.6, stick: 0.3 }],
		[2.2, { turn: -0.5, tilt: -0.32, bend: -0.42, sx: 0.95, sy: 1.08, eyeL: 0.5, eyeR: 0.5, gx: 0.8, mx: 0.8, my: 0.6, stick: 0.3, glow: 0.5 }],
		[2.6, {}]
	]
} satisfies Expression;
