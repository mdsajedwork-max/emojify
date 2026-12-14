import { SQUINT, type Expression } from '../pose';

export default {
	keys: [
		[0, {}],
		[0.1, { sy: 0.85, sx: 1.12, sz: 1.12, jig: 1, my: 1.55, mx: 1.1, ...SQUINT, stick: 0 }],
		[0.3, { sy: 0.93, jig: 1, my: 1.4, ...SQUINT, stick: 0.5 }],
		[0.5, { sy: 0.85, jig: 1, my: 1.55, ...SQUINT, stick: 0 }],
		[0.7, { sy: 0.93, jig: 1, my: 1.4, ...SQUINT, stick: 0.5 }],
		[0.9, { sy: 0.88, jig: 0.6, my: 1.5, ...SQUINT, stick: 0 }],
		[1.6, {}]
	]
} satisfies Expression;
