// Looped while AI works: looks up, thinks, taps the clapper. First and last keys match.
import type { Expression } from '../pose';

export default {
	random: false,
	keys: [
		[0, { gx: 0.5, gy: 0.75, turn: 0.16, tilt: 0.08, eyeL: 0.9, eyeR: 0.9, mx: 0.6, my: 0.55, glow: 1, stick: 0.3 }],
		[0.45, { gx: 0.5, gy: 0.75, turn: 0.16, tilt: 0.08, eyeL: 0.9, eyeR: 0.9, mx: 0.6, my: 0.55, glow: 0.3, stick: 0.04 }],
		[0.65, { gx: 0.5, gy: 0.75, turn: 0.16, tilt: 0.08, eyeL: 0.9, eyeR: 0.9, mx: 0.6, my: 0.55, glow: 1, stick: 0.3, sy: 0.96 }],
		[1.1, { gx: -0.5, gy: 0.75, turn: -0.14, tilt: -0.07, bend: -0.1, eyeL: 0.9, eyeR: 0.9, mx: 0.6, my: 0.55, glow: 0.3, stick: 0.04 }],
		[1.3, { gx: -0.5, gy: 0.75, turn: -0.14, tilt: -0.07, bend: -0.1, eyeL: 0.9, eyeR: 0.9, mx: 0.6, my: 0.55, glow: 1, stick: 0.3, sy: 0.96 }],
		[2.2, { gx: 0.5, gy: 0.75, turn: 0.16, tilt: 0.08, eyeL: 0.9, eyeR: 0.9, mx: 0.6, my: 0.55, glow: 1, stick: 0.3 }]
	]
} satisfies Expression;
