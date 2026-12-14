// Iron Man suiting up: red and gold armour flies in piece by piece and locks on, the eye slits power on, then it flies off.
import type { Expression } from '../pose';

export default {
	reference: true,
	keys: [
		[0, {}],
		[0.2, { sy: 0.92, sx: 1.04, sz: 1.04, eyeL: 0.5, eyeR: 0.5, stick: 0.1 }],
		[1.2, { suit: 1, sy: 0.96, eyeL: 0.5, eyeR: 0.5, stick: 0.1, jig: 0.2 }],
		[1.35, { suit: 1, sy: 1.12, sx: 0.96, sz: 0.96, glow: 1, stick: 0.5 }],
		[1.6, { suit: 1, sy: 1.05, tilt: -0.06, glow: 1, stick: 0.35 }],
		[2.4, { suit: 1, sy: 1.05, tilt: -0.06, turn: 0.2, glow: 1, stick: 0.35 }],
		[2.9, { suit: 0, glow: 0.3 }],
		[3.1, {}]
	]
} satisfies Expression;
