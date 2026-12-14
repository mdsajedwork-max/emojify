// Ben 10, it's hero time: raises the watch on its clapper, picks a form, slams it, a green flash, and pops out as a one-eyed alien.
import { SQUINT, type Expression } from '../pose';

export default {
	reference: true,
	fx: [[1.0, 'hero-flash', 0.7]],
	keys: [
		[0, { watch: 1 }],
		[0.35, { watch: 1, stick: 0.9, gx: 0.6, gy: 0.7, turn: 0.15, eyes: 1.1 }],
		[0.7, { watch: 1, stick: 0.9, gx: 0.6, gy: 0.7, turn: 0.15, ...SQUINT, mx: 1.2, my: 0.7 }],
		[0.85, { watch: 1, stick: 1.3, sy: 1.1, sx: 0.95, sz: 0.95, gy: 0.5, mx: 1.2, my: 1.2 }],
		[0.97, { watch: 1, stick: 0, sy: 0.72, sx: 1.18, sz: 1.18, ...SQUINT, my: 1.4, jig: 1, glow: 1 }],
		[1.35, { watch: 1, turn: 6.28, sy: 1.05, glow: 1, jig: 1, eyeL: 0.1, eyeR: 0.1, alien: 0 }],
		[1.55, { watch: 1, turn: 6.28, alien: 1, sx: 1.08, sz: 1.08, sy: 1.1, hop: 0.12, glow: 1, stick: 0.8 }],
		[2.5, { watch: 1, turn: 6.28, alien: 1, tilt: -0.08, bend: 0.1, sy: 1.04, glow: 0.8, stick: 0.5 }],
		[2.75, { watch: 1, turn: 6.28, alien: 0, sy: 0.92 }],
		[3.0, { turn: 6.28 }]
	]
} satisfies Expression;
