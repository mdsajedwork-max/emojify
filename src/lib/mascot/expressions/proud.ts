import { SQUINT, type Expression } from '../pose';

export default {
	keys: [
		[0, {}],
		[0.3, { sx: 1.13, sz: 1.13, sy: 1.04, tilt: -0.06, ...SQUINT, mx: 1.18, my: 0.9, glow: 1, stick: 0.36 }],
		[1.0, { sx: 1.12, sz: 1.12, sy: 1.05, tilt: -0.06, ...SQUINT, mx: 1.18, my: 0.9, glow: 1, stick: 0.36 }],
		[1.4, {}]
	]
} satisfies Expression;
