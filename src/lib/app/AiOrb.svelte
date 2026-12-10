<!-- Emojify AI orb, drawn on a canvas: two glowing liquid rings orbiting one centre in 3D. Each ring is a loop of water:
     a smooth glowing stream with a wet highlight; a small wave simulation runs along it, so a pointer moving through it pushes ripples that travel around and fade,
     and a tap drops a splash and makes the whole orb sag under gravity and wobble back. `pulse()` (each keystroke)
     drops a small ripple; `thinking` speeds it up; `level` (0..1, the mic's loudness) makes it listen: the rings swell and ripple,
     the glow brightens and sparks of light orbit with the voice. One still frame with reduced motion. -->
<script lang="ts">
	import { calm } from '#lib/ds/motion.svelte.js';

	// loop: only for recording the small-orb images (AiOrbGif). Every motion is rounded to repeat exactly each `loop` units of t
	let { thinking = false, size = 170, level = 0, loop = 0 }: { thinking?: boolean; size?: number; level?: number; loop?: number } = $props();
	let lv = 0; // the voice level, smoothed
	let canvas = $state<HTMLCanvasElement>();
	let drops = 0; // ripples waiting to be dropped in (one per keystroke)

	export function pulse() {
		drops = Math.min(4, drops + 1);
	}

	// neon palette around the ring: logo yellow, pink, violet, cyan
	const STOPS = [
		[255, 207, 63],
		[255, 95, 168],
		[138, 107, 255],
		[63, 216, 255]
	];
	const PAL = Array.from({ length: 96 }, (_, i) => {
		const f = (i / 96) * STOPS.length;
		const a = STOPS[Math.floor(f) % STOPS.length];
		const b = STOPS[(Math.floor(f) + 1) % STOPS.length];
		const k = f % 1;
		return a.map((v, j) => Math.round(v + (b[j] - v) * k)).join(',');
	});

	// phones and small screens draw fewer points and strands (and at most 1.5x pixels), so it stays smooth
	const light = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse), (max-width: 600px)').matches;
	const N = light ? 90 : 130; // points around a ring
		const RINGS = [
		{ ax: [1, 0.35, 0.1], speed: 0.55, hue: 0, phase: 0 },
		{ ax: [-0.3, 1, 0.45], speed: 0.4, hue: 48, phase: 2.1 }
	];

	// rotate point p about a unit axis k by angle a (Rodrigues)
	function rot(p: number[], k: number[], a: number) {
		const c = Math.cos(a),
			s = Math.sin(a),
			d = (k[0] * p[0] + k[1] * p[1] + k[2] * p[2]) * (1 - c);
		return [
			p[0] * c + (k[1] * p[2] - k[2] * p[1]) * s + k[0] * d,
			p[1] * c + (k[2] * p[0] - k[0] * p[2]) * s + k[1] * d,
			p[2] * c + (k[0] * p[1] - k[1] * p[0]) * s + k[2] * d
		];
	}
	const unit = (v: number[]) => {
		const l = Math.hypot(v[0], v[1], v[2]);
		return v.map((x) => x / l);
	};

	$effect(() => {
		const cv = canvas;
		if (!cv) return;
		const ctx = cv.getContext('2d')!;
		const dpr = Math.min(light ? 1.5 : 2, devicePixelRatio || 1);
		const W = size * 1.5; // room for the glow
		cv.width = cv.height = Math.round(W * dpr);
		ctx.scale(dpr, dpr);
		const R0 = size * 0.4,
			C = W / 2,
			f = size * 3; // perspective distance
		const w = (x: number) => (loop ? (Math.max(1, Math.round((x * loop) / (2 * Math.PI))) * 2 * Math.PI) / loop : x);
		const SPIN = RINGS.map((r) => w(r.speed)),
			[DRIFT, SW1, SW2, TH1, TH2] = [0.23, 0.9, 1.5, 1.4, 2.2].map(w);
		let t = 0,
			last = performance.now(),
			raf = 0,
			visible = true;

		// water along each ring: height h and speed v per point (a damped wave: ripples travel both ways and fade)
		const h = RINGS.map(() => new Float32Array(N));
		const v = RINGS.map(() => new Float32Array(N));
		// where each point was drawn last frame (canvas px), to find the points under the pointer
		const qx = RINGS.map(() => new Float32Array(N));
		const qy = RINGS.map(() => new Float32Array(N));
		// gravity: a tap makes the orb sag down and wobble back (a damped spring)
		let sag = 0,
			sagV = 0;
		// the pointer as a gravity point. Near the flow it pulls some liquid off into a small loop that orbits it (sat);
		// inside the flow the whole flow re-centres on it and rolls round it (cx, cy); moving away lets both fall back
		const sat = { x: C, y: C, vx: 0, vy: 0, m: 0, spin: 0 };
		let cx = C,
			cy = C,
			cvx = 0,
			cvy = 0,
			roll = 0,
			rollA = 0,
			rollAx = [1, 0, 0];

		// the pointer in canvas px and how far it moved since the last frame
		const ptr = { x: -1e4, y: -1e4, dx: 0, dy: 0, on: false };
		function at(e: PointerEvent) {
			const b = cv!.getBoundingClientRect();
			return [((e.clientX - b.left) / b.width) * W, ((e.clientY - b.top) / b.height) * W];
		}
		function move(e: PointerEvent) {
			const [x, y] = at(e);
			if (ptr.on) {
				ptr.dx += x - ptr.x;
				ptr.dy += y - ptr.y;
			}
			ptr.x = x;
			ptr.y = y;
			ptr.on = true;
		}
		function tap(e: PointerEvent) {
			const [x, y] = at(e);
			if (Math.hypot(x - C, y - C) > R0 * 1.4) return;
			sagV += 2.2; // the water drops...
			// ...and the points under the finger are pushed in, sending ripples round the ring
			for (let ri = 0; ri < RINGS.length; ri++)
				for (let i = 0; i < N; i++) {
					const d = Math.hypot(qx[ri][i] - x, qy[ri][i] - y);
					if (d < R0 * 0.6) v[ri][i] -= 0.9 * (1 - d / (R0 * 0.6));
				}
			wake();
		}
		const leave = () => (ptr.on = false);
		addEventListener('pointermove', move, { passive: true });
		cv.addEventListener('pointerdown', tap);
		document.addEventListener('pointerleave', leave);
		// a finger lifted is gone: the loose liquid falls back
		const lift = (e: PointerEvent) => e.pointerType !== 'mouse' && leave();
		addEventListener('pointerup', lift);
		addEventListener('pointercancel', lift);

		function step(dt: number) {
			// the pointer pushes the water it passes through, along its own direction (outward or inward)
			if (ptr.on && Math.hypot(ptr.dx, ptr.dy) > 0.5) {
				const reach = R0 * 0.35;
				for (let ri = 0; ri < RINGS.length; ri++)
					for (let i = 0; i < N; i++) {
						const d = Math.hypot(qx[ri][i] - ptr.x, qy[ri][i] - ptr.y);
						if (d > reach) continue;
						const ox = qx[ri][i] - C,
							oy = qy[ri][i] - C;
						const l = Math.hypot(ox, oy) || 1;
						const push = (ptr.dx * ox + ptr.dy * oy) / l; // the move's outward part
						v[ri][i] += Math.max(-1, Math.min(1, push / R0)) * (roll > 0.5 ? 0.5 : 1.6) * (1 - d / reach);
					}
			}
			ptr.dx = ptr.dy = 0;
			// the voice: quick to rise, slower to fall, and loud moments splash ripples into the rings
			lv += ((level ?? 0) - lv) * Math.min(1, dt * (level > lv ? 18 : 6));
			if (lv > 0.12) for (let ri = 0; ri < RINGS.length; ri++) v[ri][Math.floor(Math.random() * N)] += lv * 0.9 * dt * 30 * 0.05;
			// a keystroke drops a ripple somewhere on a ring
			while (drops > 0) {
				drops--;
				v[Math.floor(Math.random() * RINGS.length)][Math.floor(Math.random() * N)] += 0.5;
			}
			// the wave itself, in two small steps for stability
			const d = dt / 2;
			for (let sub = 0; sub < 2; sub++)
				for (let ri = 0; ri < RINGS.length; ri++) {
					const H = h[ri],
						V = v[ri];
					for (let i = 0; i < N; i++) {
						const l = H[(i + N - 1) % N],
							r = H[(i + 1) % N];
						V[i] += (900 * (l + r - 2 * H[i]) - 40 * H[i]) * d; // spread to neighbours, spring back to round
						V[i] *= 1 - 1.6 * d; // fade
					}
					for (let i = 0; i < N; i++) H[i] = Math.max(-0.35, Math.min(0.35, H[i] + V[i] * d));
				}
			// gravity spring
			sagV += (-28 * sag - 3.2 * sagV) * dt;
			sag += sagV * dt;

			// the pointer's pull: inside the flow, near it, or away
			const pd = ptr.on ? Math.hypot(ptr.x - C, ptr.y - C) : Infinity;
			const inside = pd < R0 * 0.85;
			const near = !inside && pd < R0 * 2.2;
			// the flow's centre springs toward the pointer while it's inside, and back to the middle after
			const tx = inside ? C + (ptr.x - C) * 0.35 : C,
				ty = inside ? C + (ptr.y - C) * 0.35 : C;
			// a soft, critically damped spring: glides over without overshooting or wobbling
			cvx += ((tx - cx) * 5 - cvx * 4.5) * dt;
			cvy += ((ty - cy) * 5 - cvy * 4.5) * dt;
			cx += cvx * dt;
			cy += cvy * dt;
			roll += ((inside ? 1 : 0) - roll) * Math.min(1, dt * 1.2);
			// the loose liquid: grows near the pointer, shrinks back into the flow away from it
			sat.m += ((near ? 1 : 0) - sat.m) * Math.min(1, dt * (near ? 1.6 : 2.4));
			// it follows the pointer with a lag, circling it; falling back, it heads for the flow's edge
			const ang = Math.atan2(ptr.y - cy, ptr.x - cx);
			const lim = W / 2 - R0 * 0.35; // stays on the canvas
			const gx = near ? ptr.x + Math.cos(t * 3) * R0 * 0.18 : cx + Math.cos(ang) * R0,
				gy = near ? ptr.y + Math.sin(t * 3) * R0 * 0.18 : cy + Math.sin(ang) * R0;
			const gl = Math.hypot(gx - C, gy - C);
			const sx = gl > lim ? C + ((gx - C) / gl) * lim : gx,
				sy = gl > lim ? C + ((gy - C) / gl) * lim : gy;
			sat.vx += ((sx - sat.x) * 14 - sat.vx * 4) * dt;
			sat.vy += ((sy - sat.y) * 14 - sat.vy * 4) * dt;
			sat.x += sat.vx * dt;
			sat.y += sat.vy * dt;
			sat.spin += dt * (2 + Math.hypot(sat.vx, sat.vy) / R0);
			// the liquid leaving thins the flow where it left (a dip that ripples away)
			if (sat.m > 0.02 && near) {
				const ri = 0;
				for (let i = 0; i < N; i++) {
					const dd = Math.hypot(qx[ri][i] - ptr.x, qy[ri][i] - ptr.y);
					if (dd < R0 * 0.5) v[ri][i] -= 0.4 * dt * (1 - dd / (R0 * 0.5));
				}
			}
		}

		// one liquid tube along a line of points: a faint haze, a see-through body, then a thin neon core.
		// Round caps on short overlapping pieces make it read as one smooth, gel-like stream (no wireframe strands).
		const LX = new Float32Array(N + 1),
			LY = new Float32Array(N + 1),
			LW = new Float32Array(N + 1),
			LD = new Float32Array(N + 1),
			LC = new Int16Array(N + 1);
		function liquid(n: number, alpha: number) {
			ctx.lineCap = 'round';
			for (let pass = 0; pass < 3; pass++) {
				for (let i = 1; i <= n; i++) {
					const w = (LW[i] + LW[i - 1]) / 2,
						d = (LD[i] + LD[i - 1]) / 2;
					const c = PAL[LC[i]];
					let ox = 0,
						oy = 0;
					if (pass === 0) {
						// a faint coloured haze
						ctx.lineWidth = w * 2.4;
						ctx.strokeStyle = `rgba(${c},${0.025 * alpha})`;
					} else if (pass === 1) {
						// the body: see-through, darker toward the back
						ctx.lineWidth = w * 1.1;
						ctx.strokeStyle = `rgba(${c},${(0.05 + d * 0.13) * alpha})`;
					} else {
						// the neon core: a thin, saturated line along the stream, brightest in front
						ox = oy = -w * 0.18;
						ctx.lineWidth = Math.max(0.8, w * 0.28);
						ctx.strokeStyle = `rgba(${c},${(0.35 + d * 0.5) * alpha})`;
					}
					ctx.beginPath();
					ctx.moveTo(LX[i - 1] + ox, LY[i - 1] + oy);
					ctx.lineTo(LX[i] + ox, LY[i] + oy);
					ctx.stroke();
				}
			}
		}

		/** The loose liquid: a small wobbling loop round the pointer, joined to the flow by a stretching thread while it
		 *  pulls away or falls back. */
		function drawSat() {
			if (sat.m < 0.02) return;
			const r = R0 * 0.26 * Math.sqrt(sat.m);
			const ax = unit([Math.sin(sat.spin * 0.7), 1, Math.cos(sat.spin * 0.5)]);
			const n = light ? 40 : 56;
			for (let i = 0; i <= n; i++) {
				const th = (i / n) * Math.PI * 2;
				const rr = r * (1 + Math.sin(3 * th + sat.spin * 2) * 0.12 + Math.sin(5 * th - sat.spin * 3) * 0.06);
				const p = rot([Math.cos(th) * rr, Math.sin(th) * rr, 0], ax, sat.spin);
				LX[i] = sat.x + p[0];
				LY[i] = sat.y + p[1];
				LW[i] = r * 0.3 * (1 + Math.sin(2 * th + sat.spin) * 0.35);
				LD[i] = (p[2] / r + 1) / 2;
				LC[i] = (Math.floor((i / n) * 96) + Math.floor(t * 8) + 24) % 96;
			}
			liquid(n, sat.m);
			// the thread: strongest half-way through pulling off (or merging back); thins toward its middle like a drop
			const thread = Math.min(1, sat.m * (1 - sat.m) * 4 + (sat.m > 0.05 && Math.hypot(sat.x - cx, sat.y - cy) < R0 * 1.5 ? 0.3 : 0));
			if (thread < 0.03) return;
			const a = Math.atan2(sat.y - cy, sat.x - cx);
			const ex = cx + Math.cos(a) * R0,
				ey = cy + Math.sin(a) * R0;
			const mx = (ex + sat.x) / 2,
				my = (ey + sat.y) / 2 + r * 0.5; // sags under gravity
			const m = 16;
			for (let i = 0; i <= m; i++) {
				const u = i / m;
				LX[i] = (1 - u) * (1 - u) * ex + 2 * (1 - u) * u * mx + u * u * sat.x;
				LY[i] = (1 - u) * (1 - u) * ey + 2 * (1 - u) * u * my + u * u * sat.y;
				LW[i] = R0 * 0.07 * (1 - Math.sin(u * Math.PI) * 0.75);
				LD[i] = 0.6;
				LC[i] = (Math.floor(t * 8) + 40 + i) % 96;
			}
			liquid(m, thread);
		}

		// idle (nobody near it, no typing, voice or thinking for 2 s): about 15 frames a second, to spare the battery
		let activeAt = performance.now();
		function draw(now: number) {
			const near = ptr.on && Math.hypot(ptr.x - C, ptr.y - C) < R0 * 2.5;
			if (near || drops > 0 || level > 0.1 || thinking || Math.abs(sagV) > 0.05) activeAt = now;
			if (now - activeAt > 2000 && now - last < 66) {
				raf = !calm() && visible && !document.hidden ? requestAnimationFrame(draw) : 0;
				return;
			}
			const dt = Math.min(0.1, (now - last) / 1000); // idle frames are ~66 ms apart: step in pieces so it keeps its speed
			last = now;
			for (let i = 0, k = Math.ceil(dt / 0.034); i < k; i++) step(dt / k);
			const stir = Math.min(1, Math.abs(sag) * 2 + Math.abs(sagV) * 0.3);
			t += dt * (thinking ? 3 : 1);

			ctx.clearRect(0, 0, W, W);
			ctx.globalCompositeOperation = 'lighter';

			// soft core light
			const g = ctx.createRadialGradient(cx, cy + sag * R0 * 0.15, 0, cx, cy, R0 * (0.75 + stir * 0.25 + lv * 0.35));
			g.addColorStop(0, `rgba(255,230,170,${0.14 + stir * 0.15 + lv * 0.4})`);
			g.addColorStop(0.5, 'rgba(160,110,255,0.06)');
			g.addColorStop(1, 'rgba(0,0,0,0)');
			ctx.fillStyle = g;
			ctx.fillRect(0, 0, W, W);

			// pointer inside: the flow rolls round it (about the axis across the pointer's direction); once the pointer
			// leaves, the roll eases back to rest and the axis stops following the pointer
			if (roll > 0.5) {
				const rl = Math.hypot(ptr.x - cx, ptr.y - cy);
				// the roll axis turns toward the pointer's direction slowly, so small moves don't jerk it
				if (rl > 1) rollAx = unit([rollAx[0] + (-(ptr.y - cy) / rl - rollAx[0]) * dt * 2, rollAx[1] + ((ptr.x - cx) / rl - rollAx[1]) * dt * 2, 0.0001]);
				rollA += dt * roll * 0.9;
			} else rollA *= 1 - Math.min(1, dt * 1.5);

			RINGS.forEach((r, ri) => {
				const turn = t * SPIN[ri] + r.phase;
				const tilt = Math.sin(t * DRIFT + ri) * 0.6; // the axis itself drifts
				const ax = unit([r.ax[0] + tilt * 0.3, r.ax[1], r.ax[2] + tilt * 0.3]);
				const H = h[ri];
				for (let i = 0; i <= N; i++) {
					const ii = i % N;
					const th = (ii / N) * Math.PI * 2;
					// a calm swell of its own, plus the simulated water
					const R = R0 * (1 + lv * 0.14 + Math.sin(2 * th + t * SW1 + r.phase) * 0.05 + Math.sin(3 * th - t * SW2) * 0.035 + H[ii]);
					const p1 = rot([Math.cos(th) * R, Math.sin(th) * R, 0], ax, turn);
					const p = Math.abs(rollA) > 0.001 ? rot(p1, rollAx, rollA) : p1;
					const k = f / (f - p[2]);
					let x = cx + p[0] * k,
						y = cy + p[1] * k;
					// gravity: the lower half hangs further, like a drop stretching and springing back
					y += sag * R0 * 0.22 * (1 + (y - cy) / R0);
					x -= (x - cx) * sag * 0.06;
					qx[ri][ii] = x;
					qy[ri][ii] = y;
					LX[i] = x;
					LY[i] = y;
					// the stream is thicker where the water is high and where it is near, and swells along its length
					LW[i] = R0 * k * (0.1 + 0.05 * Math.sin(2 * th - t * TH1 + ri) + 0.03 * Math.sin(5 * th + t * TH2) + Math.abs(H[ii]) * 0.4);
					LD[i] = (p[2] / R0 + 1) / 2; // 0 back .. 1 front
					LC[i] = (Math.floor((ii / N) * 96) + r.hue + Math.floor(t * 8)) % 96;
				}
				liquid(N, 1 + stir * 0.25);
			});
			drawSat();
			// listening: sparks of light orbit the rings, pushed out and brightened by the voice
			if (lv > 0.03) {
				const n = 14;
				for (let i = 0; i < n; i++) {
					const a = (i / n) * Math.PI * 2 + t * (0.6 + (i % 3) * 0.25);
					const rr = R0 * (1.1 + lv * 0.3 * (0.6 + 0.4 * Math.sin(t * 5 + i * 1.7)));
					const x = cx + Math.cos(a) * rr,
						y = cy + Math.sin(a) * rr * 0.92;
					const c = PAL[(i * 7 + Math.floor(t * 8)) % 96];
					ctx.fillStyle = `rgba(${c},${Math.min(1, lv * 1.6)})`;
					ctx.beginPath();
					ctx.arc(x, y, R0 * (0.025 + lv * 0.03), 0, Math.PI * 2);
					ctx.fill();
				}
			}
			raf = !calm() && visible && !document.hidden ? requestAnimationFrame(draw) : 0;
		}
		function wake() {
			if (!raf && visible && !document.hidden && !calm()) {
				last = performance.now();
				raf = requestAnimationFrame(draw);
			}
		}
		// stop drawing while scrolled away or the tab is hidden (saves battery on phones)
		const io = new IntersectionObserver(([e]) => {
			visible = e.isIntersecting;
			wake();
		});
		io.observe(cv);
		document.addEventListener('visibilitychange', wake);
		raf = requestAnimationFrame(draw);
		return () => {
			cancelAnimationFrame(raf);
			io.disconnect();
			removeEventListener('pointermove', move);
			cv.removeEventListener('pointerdown', tap);
			document.removeEventListener('pointerleave', leave);
			removeEventListener('pointerup', lift);
			removeEventListener('pointercancel', lift);
			document.removeEventListener('visibilitychange', wake);
		};
	});
</script>

<canvas bind:this={canvas} class="orb" style:--z="{size * 1.5}px" aria-hidden="true"></canvas>

<style>
	.orb {
		display: block;
		width: var(--z);
		height: var(--z);
		margin: calc(var(--z) / -6) auto; /* the glow room overlaps the space around it */
		filter: drop-shadow(0 0 10px rgb(255 120 200 / 0.35));
		touch-action: manipulation;
	}
</style>
