import type { Expression } from '../pose';

export default {
	keys: [
		[0, {}],
		[0.18, { tilt: 0.14, turn: 0.18, bend: 0.1, eyeR: 0.08, mx: 1.12, my: 0.8, stick: 0.4 }],
		[0.95, { tilt: 0.14, turn: 0.18, bend: 0.1, eyeR: 0.08, mx: 1.12, my: 0.8, stick: 0.4 }],
		[1.25, {}]
	]
} satisfies Expression;
