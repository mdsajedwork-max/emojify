import type { Expression } from '../pose';

export default {
	keys: [
		[0, {}],
		[0.1, { sy: 0.84, sx: 1.12, sz: 1.12, eyes: 1.25 }],
		[0.25, { hop: 0.25, sy: 1.12, sx: 0.92, sz: 0.92, eyes: 1.3, my: 1.5, stick: 0.8, glow: 1 }],
		[0.4, { sy: 0.86, sx: 1.1, sz: 1.1, eyes: 1.25, my: 1.3, stick: 0.2 }],
		[0.55, { hop: 0.25, sy: 1.12, sx: 0.92, sz: 0.92, eyes: 1.3, my: 1.5, stick: 0.8, glow: 1 }],
		[0.7, { sy: 0.88, sx: 1.08, sz: 1.08, eyes: 1.2, my: 1.3 }],
		[1.2, {}]
	]
} satisfies Expression;
