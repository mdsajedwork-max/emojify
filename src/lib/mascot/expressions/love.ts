import { SQUINT, type Expression } from '../pose';

export default {
	keys: [
		[0, {}],
		[0.3, { ...SQUINT, tilt: 0.12, bend: 0.1, sx: 1.06, sz: 1.06, mx: 1.1, my: 1.1, glow: 1, stick: 0.45 }],
		[0.7, { ...SQUINT, tilt: -0.12, bend: -0.1, sx: 1.06, sz: 1.06, mx: 1.1, my: 1.1, glow: 0.5, stick: 0.45 }],
		[1.1, { ...SQUINT, tilt: 0.1, bend: 0.08, sx: 1.05, sz: 1.05, mx: 1.1, my: 1.1, glow: 1, stick: 0.45 }],
		[1.6, {}]
	]
} satisfies Expression;
