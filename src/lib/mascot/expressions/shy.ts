import type { Expression } from '../pose';

export default {
	keys: [
		[0, {}],
		[0.3, { gx: 0.6, gy: -0.5, tilt: -0.15, turn: 0.22, bend: -0.1, mx: 0.7, my: 0.6, sx: 0.96, sz: 0.96, stick: 0.12, glow: 0.4 }],
		[1.1, { gx: 0.6, gy: -0.5, tilt: -0.17, turn: 0.24, bend: -0.12, mx: 0.72, my: 0.6, sx: 0.96, sz: 0.96, stick: 0.12, glow: 0.4 }],
		[1.5, {}]
	]
} satisfies Expression;
