import type { Expression } from '../pose';

export default {
	keys: [
		[0, {}],
		[0.25, { eyeL: 0.5, eyeR: 0.5, tilt: -0.1, turn: -0.15, mx: 1.2, my: 0.7, sy: 1.04, stick: 0.5 }],
		[0.55, { eyeL: 0.5, eyeR: 0.08, tilt: -0.1, turn: -0.15, mx: 1.2, my: 0.7, sy: 1.04, stick: 0.5, glow: 0.8 }],
		[0.8, { eyeL: 0.5, eyeR: 0.5, tilt: -0.1, turn: -0.15, mx: 1.2, my: 0.7, sy: 1.04, stick: 0.5 }],
		[1.4, {}]
	]
} satisfies Expression;
