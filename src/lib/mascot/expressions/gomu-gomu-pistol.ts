// Gomu Gomu no Pistol: wind way back, stretch far forward, snap back with a wobble.
import { SQUINT, type Expression } from '../pose';

export default {
	reference: true,
	fx: [[0.55, 'speed-lines', 0.5]],
	keys: [
		[0, {}],
		[0.3, { turn: -0.6, bend: -0.4, tilt: -0.1, sy: 0.92, sx: 1.06, sz: 0.9, ...SQUINT, mx: 1.3, my: 1.2, stick: 0.2 }],
		[0.5, { turn: -0.7, bend: -0.45, tilt: -0.12, sy: 0.9, sz: 0.88, ...SQUINT, mx: 1.35, my: 1.3, stick: 0.2, jig: 0.3 }],
		[0.62, { turn: 0.25, bend: 0.5, sz: 1.6, sx: 0.85, sy: 0.95, eyes: 1.25, mx: 1.4, my: 1.6, stick: 0.9 }],
		[0.85, { turn: 0.25, bend: 0.5, sz: 1.6, sx: 0.85, sy: 0.95, eyes: 1.25, mx: 1.4, my: 1.6, stick: 0.9 }],
		[1.0, { sz: 0.85, sx: 1.1, bend: -0.1, jig: 1, ...SQUINT, mx: 1.4, my: 1.4, stick: 0.4 }],
		[1.7, {}]
	]
} satisfies Expression;
