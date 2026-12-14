// Kamehameha: crouch to the side, charge in pulses, then a big forward blast.
import { SQUINT, type Expression } from '../pose';

export default {
	reference: true,
	fx: [[0.2, 'ki-charge', 0.95], [1.1, 'ki-beam', 1.1]],
	keys: [
		[0, {}],
		[0.25, { sy: 0.8, sx: 1.12, sz: 1.12, turn: 0.45, bend: 0.15, ...SQUINT, mx: 0.8, my: 1.2, stick: 0.1, glow: 0.3 }],
		[0.5, { sy: 0.78, sx: 1.14, sz: 1.14, turn: 0.5, bend: 0.15, jig: 0.5, ...SQUINT, mx: 0.8, my: 1.3, stick: 0.1, glow: 0.8 }],
		[0.75, { sy: 0.8, sx: 1.12, sz: 1.12, turn: 0.45, bend: 0.15, jig: 0.5, ...SQUINT, mx: 0.8, my: 1.2, stick: 0.1, glow: 0.4 }],
		[1.0, { sy: 0.76, sx: 1.16, sz: 1.16, turn: 0.5, bend: 0.18, jig: 0.8, ...SQUINT, mx: 0.8, my: 1.4, stick: 0.1, glow: 1 }],
		[1.15, { sy: 1.1, sx: 0.95, sz: 1.2, turn: -0.1, bend: -0.25, eyes: 1.3, mx: 1.3, my: 1.7, stick: 1.2, glow: 1, jig: 1 }],
		[1.9, { sy: 1.06, sz: 1.12, turn: -0.08, bend: -0.2, eyes: 1.25, mx: 1.25, my: 1.5, stick: 1.1, glow: 1, jig: 0.6 }],
		[2.4, {}]
	]
} satisfies Expression;
