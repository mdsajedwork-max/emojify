// The Matrix dodge: a slow-motion lean all the way back, a wobble, and snap upright.
import type { Expression } from '../pose';

export default {
	reference: true,
	fx: [[0.3, 'bullets', 1.4]],
	keys: [
		[0, {}],
		[0.2, { eyes: 1.2, gy: 0.2, stick: 0.2 }],
		[1.0, { bend: -0.9, tilt: -0.25, sy: 1.05, eyes: 1.25, gy: 0.9, mx: 0.6, my: 0.7, stick: 0.15 }],
		[1.5, { bend: -0.95, tilt: -0.28, jig: 0.3, sy: 1.05, eyes: 1.25, gy: 0.9, mx: 0.6, my: 0.7, stick: 0.15 }],
		[1.7, { bend: 0.1, tilt: 0.04, sy: 0.95, eyeL: 0.5, eyeR: 0.5, mx: 1.15, my: 0.8, stick: 0.4 }],
		[2.2, {}]
	]
} satisfies Expression;
