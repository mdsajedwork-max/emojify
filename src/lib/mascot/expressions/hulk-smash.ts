// Hulk smash: scowls, turns deep green and huge, smashes twice, then calms down back to normal.
import { SQUINT, type Expression } from '../pose';

export default {
	reference: true,
	fx: [[1.18, 'shockwave', 0.5], [1.58, 'shockwave', 0.55]],
	keys: [
		[0, {}],
		[0.3, { frown: 0.8, eyeL: 0.6, eyeR: 0.6, gy: -0.2, mx: 1.1, my: -0.6, stick: 0.1 }],
		[0.8, { green: 1, sx: 1.32, sz: 1.32, sy: 1.18, jig: 0.8, frown: 1, eyeL: 0.55, eyeR: 0.55, gy: -0.15, mx: 1.25, my: -0.85, stick: 0.5 }],
		[1.1, { green: 1, sx: 1.38, sz: 1.38, sy: 1.24, hop: 0.12, jig: 1, frown: 1, eyeL: 0.55, eyeR: 0.55, gy: -0.15, mx: 1.25, my: -0.85, stick: 1 }],
		[1.2, { green: 1, sx: 1.5, sz: 1.5, sy: 0.85, jig: 1, frown: 1, eyeL: 0.55, eyeR: 0.55, gy: -0.15, mx: 1.25, my: -0.85, stick: 0 }],
		[1.5, { green: 1, sx: 1.38, sz: 1.38, sy: 1.22, hop: 0.12, jig: 1, frown: 1, eyeL: 0.55, eyeR: 0.55, gy: -0.15, mx: 1.25, my: -0.85, stick: 1 }],
		[1.6, { green: 1, sx: 1.5, sz: 1.5, sy: 0.85, jig: 1, frown: 1, eyeL: 0.55, eyeR: 0.55, gy: -0.15, mx: 1.25, my: -0.85, stick: 0 }],
		[2.2, { green: 1, sx: 1.35, sz: 1.35, sy: 1.15, jig: 0.4, frown: 1, eyeL: 0.55, eyeR: 0.55, gy: -0.15, mx: 1.25, my: -0.85 }],
		[2.8, { green: 0, sy: 0.97, eyes: 1.1, gx: -0.3, mx: 0.85, my: 0.8, stick: 0.2 }],
		[3.1, { ...SQUINT, mx: 1.1, my: 1.1, stick: 0.4 }],
		[3.4, {}]
	]
} satisfies Expression;
