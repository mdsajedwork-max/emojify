import type { Expression } from '../pose';

export default {
	keys: [
		[0, {}],
		[0.18, { bend: 0, gy: -0.3, sy: 0.92, eyeL: 0.8, eyeR: 0.8, mx: 1.1 }],
		[0.36, { gy: 0.1, sy: 1.02, mx: 1.1 }],
		[0.54, { gy: -0.3, sy: 0.92, eyeL: 0.8, eyeR: 0.8, mx: 1.1 }],
		[0.72, { gy: 0.1, sy: 1.02, mx: 1.1 }],
		[1.1, {}]
	]
} satisfies Expression;
