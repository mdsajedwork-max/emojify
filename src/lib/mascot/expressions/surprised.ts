import type { Expression } from '../pose';

export default {
	keys: [
		[0, {}],
		[0.12, { sy: 0.9, sx: 1.06, sz: 1.06 }],
		[0.3, { sy: 1.2, sx: 0.88, sz: 0.9, hop: 0.05, eyes: 1.35, mx: 0.55, my: 1.25, stick: 0.75, glow: 0.6 }],
		[0.95, { sy: 1.16, sx: 0.9, sz: 0.92, eyes: 1.3, mx: 0.55, my: 1.2, stick: 0.7, glow: 0.6 }],
		[1.3, {}]
	]
} satisfies Expression;
