// Rasengan: a fast spin charging the glow, lean back, thrust forward.
import { SQUINT, type Expression } from '../pose';

export default {
	reference: true,
	fx: [[0.15, 'rasengan', 1.6]],
	keys: [
		[0, {}],
		[0.15, { sy: 0.9, ...SQUINT, glow: 0.3, stick: 0.5 }],
		[0.9, { turn: 6.28, sy: 0.92, jig: 0.4, ...SQUINT, glow: 1, stick: 0.6 }],
		[1.1, { turn: 6.28, bend: -0.3, sy: 1.05, eyes: 1.2, glow: 1, stick: 0.9, my: 1.3 }],
		[1.25, { turn: 6.28, bend: 0.35, sz: 1.2, sy: 0.95, eyes: 1.25, glow: 1, stick: 0.2, my: 1.5, jig: 0.8 }],
		[1.7, { turn: 6.28, bend: 0.1, ...SQUINT, mx: 1.2, my: 1.1, glow: 0.5 }],
		[2.2, { turn: 6.28 }]
	]
} satisfies Expression;
