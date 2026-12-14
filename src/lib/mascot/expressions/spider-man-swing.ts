// Spider-Man's web swing: crouch, a big swinging arc, a low landing.
import type { Expression } from '../pose';

export default {
	reference: true,
	fx: [[0.25, 'web', 0.9]],
	keys: [
		[0, {}],
		[0.2, { sy: 0.82, sx: 1.1, sz: 1.1, bend: 0.2, gx: 0.6, gy: 0.5, stick: 0.5 }],
		[0.45, { hop: 0.3, tilt: -0.5, bend: -0.35, turn: 0.3, sy: 1.08, eyes: 1.2, stick: 0.8 }],
		[0.7, { hop: 0.35, tilt: 0.1, bend: 0, turn: 0, sy: 1.1, eyes: 1.2, my: 1.3, stick: 0.8 }],
		[0.95, { hop: 0.2, tilt: 0.5, bend: 0.35, turn: -0.3, sy: 1.05, eyes: 1.2, stick: 0.6 }],
		[1.15, { hop: 0, sy: 0.78, sx: 1.12, sz: 1.12, bend: 0.25, tilt: 0.1, gx: -0.5, stick: 0.3 }],
		[1.8, {}]
	]
} satisfies Expression;
