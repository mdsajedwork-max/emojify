import { SQUINT, type Expression } from '../pose';

export default {
	keys: [
		[0, {}],
		[0.2, { turn: 0.3, tilt: 0.14, bend: 0.2, hop: 0.06, ...SQUINT, my: 1.2, stick: 0.5 }],
		[0.45, { turn: -0.3, tilt: -0.14, bend: -0.2, hop: 0, ...SQUINT, my: 1.2, stick: 0.1 }],
		[0.7, { turn: 0.3, tilt: 0.14, bend: 0.2, hop: 0.06, ...SQUINT, my: 1.2, stick: 0.5 }],
		[0.95, { turn: -0.3, tilt: -0.14, bend: -0.2, hop: 0, ...SQUINT, my: 1.2, stick: 0.1 }],
		[1.5, {}]
	]
} satisfies Expression;
