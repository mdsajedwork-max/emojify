import type { Expression } from '../pose';

export default {
	keys: [
		[0, {}],
		[0.4, { eyeL: 0.3, eyeR: 0.3, gy: -0.3, tilt: 0.08, stick: 0.1 }],
		[0.8, { eyeL: 0.12, eyeR: 0.12, gy: -0.4, bend: 0.12, tilt: 0.14, sy: 0.95, stick: 0.04 }],
		[1.1, { eyeL: 0.12, eyeR: 0.12, my: 1.6, mx: 0.7, sy: 1.06, tilt: -0.04, stick: 0.5 }],
		[1.6, { eyeL: 0.2, eyeR: 0.2, my: 0.9, sy: 0.97, tilt: 0.1, stick: 0.12 }],
		[2.1, {}]
	]
} satisfies Expression;
