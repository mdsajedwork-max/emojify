// Super Saiyan power-up: shaking, squashing down, then an explosive stretch with full glow.
import type { Expression } from '../pose';

export default {
	reference: true,
	fx: [[0.9, 'aura', 1.4]],
	keys: [
		[0, {}],
		[0.3, { sy: 0.88, sx: 1.08, sz: 1.08, jig: 0.6, eyeL: 0.4, eyeR: 0.4, mx: 1.2, my: 0.5, glow: 0.3, stick: 0.1 }],
		[0.7, { sy: 0.82, sx: 1.12, sz: 1.12, jig: 1, eyeL: 0.35, eyeR: 0.35, mx: 1.3, my: 1.3, glow: 0.6, stick: 0.1 }],
		[1.0, { sy: 0.78, sx: 1.14, sz: 1.14, jig: 1, eyeL: 0.3, eyeR: 0.3, mx: 1.35, my: 1.6, glow: 0.8, stick: 0 }],
		[1.15, { sy: 1.22, sx: 0.92, sz: 0.92, hop: 0.1, eyes: 1.2, eyeL: 0.7, eyeR: 0.7, mx: 1.3, my: 1.8, glow: 1, stick: 1.2, jig: 0.5 }],
		[1.9, { sy: 1.12, sx: 0.96, sz: 0.96, eyeL: 0.6, eyeR: 0.6, mx: 1.1, my: 0.6, glow: 1, stick: 0.8, tilt: -0.05 }],
		[2.4, {}]
	]
} satisfies Expression;
