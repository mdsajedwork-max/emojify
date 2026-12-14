import { SQUINT, type Expression } from '../pose';

export default {
	keys: [
		[0, {}],
		[0.14, { sy: 0.86, sx: 1.1, sz: 1.1, ...SQUINT }],
		[0.34, { hop: 0.2, sy: 1.1, sx: 0.94, sz: 0.94, ...SQUINT, my: 1.3, stick: 0.55 }],
		[0.58, { sy: 0.88, sx: 1.08, sz: 1.08, ...SQUINT, my: 1.2 }],
		[0.8, { sy: 1.03, ...SQUINT }],
		[1.3, {}]
	]
} satisfies Expression;
