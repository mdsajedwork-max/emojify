// Thor's hammer: a hammer lands on the clapper, it lifts it high as lightning strikes, then slams it down.
import { SQUINT, type Expression } from '../pose';

export default {
	reference: true,
	fx: [[0.55, 'lightning', 0.55], [1.05, 'shockwave', 0.6]],
	keys: [
		[0, { hammer: 1 }],
		[0.3, { hammer: 1, sy: 0.92, eyes: 1.1, stick: 0.2 }],
		[0.6, { hammer: 1, gy: 0.8, bend: -0.15, sy: 1.12, sx: 0.94, sz: 0.94, stick: 1.3, glow: 0.5, eyes: 1.1 }],
		[0.9, { hammer: 1, gy: 0.9, sy: 1.16, sx: 0.92, sz: 0.92, stick: 1.4, glow: 1, eyes: 1.2, jig: 0.4 }],
		[1.02, { hammer: 1, gy: -0.4, sy: 0.72, sx: 1.2, sz: 1.2, stick: 0, glow: 1, ...SQUINT, my: 1.3 }],
		[1.3, { hammer: 1, sy: 0.86, sx: 1.1, sz: 1.1, jig: 1, stick: 0, glow: 0.5, ...SQUINT, my: 1.1 }],
		[1.9, { hammer: 1, tilt: -0.05, ...SQUINT, mx: 1.15, stick: 0.3 }],
		[2.1, {}]
	]
} satisfies Expression;
