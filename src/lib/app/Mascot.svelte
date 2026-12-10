<!-- Emojify mascot: the logo as a 3D cartoon buddy bot (model: scripts/mascot/buddy.sculta, built with Sculta to
     static/mascot/buddy.glb). Rendered with three.js: studio key/fill/rim lights, soft reflections, a dark outline
     like the flat logo, and a contact shadow. Expressions squash, stretch, bend and jiggle the whole bot and pose its
     parts (clapper, eyes, mouth, antenna). It draws only while an expression plays: `play()` runs one, and while any
     AI request runs (onAiBusy) it loops "thinking". At rest it is one still frame. With reduced motion, rest only. -->
<script lang="ts">
	import type * as T from 'three';
	import { onAiBusy } from '#lib/gemini.js';
	import { calm } from '#lib/ds/motion.svelte.js';

	let { size = 64, onready, onfail }: { size?: number; onready?: () => void; onfail?: () => void } = $props();
	let canvas = $state<HTMLCanvasElement>();

	// ---- poses: every expression is keyframes of these numbers; REST is the friendly default ----
	type Pose = {
		sx: number; sy: number; sz: number; // whole-body squash / stretch / puff (from the floor up)
		bend: number; jig: number; // lean the top sideways; wobble
		hop: number; turn: number; tilt: number; // jump, turn (y), tilt (z)
		stick: number; // clapper stick opening (rad)
		eyeL: number; eyeR: number; eyes: number; // eye height (blink 0.08 .. wide), and overall eye size
		gx: number; gy: number; // gaze
		mx: number; my: number; // mouth width / opening
		glow: number; // antenna bulb glow
	};
	const REST: Pose = { sx: 1, sy: 1, sz: 1, bend: 0, jig: 0, hop: 0, turn: 0, tilt: 0, stick: 0.28, eyeL: 1, eyeR: 1, eyes: 1, gx: 0, gy: 0, mx: 1, my: 1, glow: 0 };
	type Key = [number, Partial<Pose>];
	const SQUINT = { eyeL: 0.32, eyeR: 0.32 };
	const TRACKS: Record<string, Key[]> = {
		happy: [
			[0, {}],
			[0.14, { sy: 0.86, sx: 1.1, sz: 1.1, ...SQUINT }],
			[0.34, { hop: 0.2, sy: 1.1, sx: 0.94, sz: 0.94, ...SQUINT, my: 1.3, stick: 0.55 }],
			[0.58, { sy: 0.88, sx: 1.08, sz: 1.08, ...SQUINT, my: 1.2 }],
			[0.8, { sy: 1.03, ...SQUINT }],
			[1.3, {}]
		],
		wink: [
			[0, {}],
			[0.18, { tilt: 0.14, turn: 0.18, bend: 0.1, eyeR: 0.08, mx: 1.12, my: 0.8, stick: 0.4 }],
			[0.95, { tilt: 0.14, turn: 0.18, bend: 0.1, eyeR: 0.08, mx: 1.12, my: 0.8, stick: 0.4 }],
			[1.25, {}]
		],
		laugh: [
			[0, {}],
			[0.1, { sy: 0.85, sx: 1.12, sz: 1.12, jig: 1, my: 1.55, mx: 1.1, ...SQUINT, stick: 0 }],
			[0.3, { sy: 0.93, jig: 1, my: 1.4, ...SQUINT, stick: 0.5 }],
			[0.5, { sy: 0.85, jig: 1, my: 1.55, ...SQUINT, stick: 0 }],
			[0.7, { sy: 0.93, jig: 1, my: 1.4, ...SQUINT, stick: 0.5 }],
			[0.9, { sy: 0.88, jig: 0.6, my: 1.5, ...SQUINT, stick: 0 }],
			[1.6, {}]
		],
		surprised: [
			[0, {}],
			[0.12, { sy: 0.9, sx: 1.06, sz: 1.06 }],
			[0.3, { sy: 1.2, sx: 0.88, sz: 0.9, hop: 0.05, eyes: 1.35, mx: 0.55, my: 1.25, stick: 0.75, glow: 0.6 }],
			[0.95, { sy: 1.16, sx: 0.9, sz: 0.92, eyes: 1.3, mx: 0.55, my: 1.2, stick: 0.7, glow: 0.6 }],
			[1.3, {}]
		],
		curious: [
			[0, {}],
			[0.32, { bend: 0.38, tilt: 0.16, turn: -0.28, gx: -0.7, gy: 0.3, eyeR: 1.15, eyeL: 0.8, mx: 0.75, stick: 0.42 }],
			[1.1, { bend: 0.38, tilt: 0.16, turn: -0.28, gx: -0.7, gy: 0.3, eyeR: 1.15, eyeL: 0.8, mx: 0.75, stick: 0.42 }],
			[1.5, {}]
		],
		proud: [
			[0, {}],
			[0.3, { sx: 1.13, sz: 1.13, sy: 1.04, tilt: -0.06, ...SQUINT, mx: 1.18, my: 0.9, glow: 1, stick: 0.36 }],
			[1.0, { sx: 1.12, sz: 1.12, sy: 1.05, tilt: -0.06, ...SQUINT, mx: 1.18, my: 0.9, glow: 1, stick: 0.36 }],
			[1.4, {}]
		],
		// looped while AI works: looks up, thinks, taps the clapper; first and last keys match
		thinking: [
			[0, { gx: 0.5, gy: 0.75, turn: 0.16, tilt: 0.08, eyeL: 0.9, eyeR: 0.9, mx: 0.6, my: 0.55, glow: 1, stick: 0.3 }],
			[0.45, { gx: 0.5, gy: 0.75, turn: 0.16, tilt: 0.08, eyeL: 0.9, eyeR: 0.9, mx: 0.6, my: 0.55, glow: 0.3, stick: 0.04 }],
			[0.65, { gx: 0.5, gy: 0.75, turn: 0.16, tilt: 0.08, eyeL: 0.9, eyeR: 0.9, mx: 0.6, my: 0.55, glow: 1, stick: 0.3, sy: 0.96 }],
			[1.1, { gx: -0.5, gy: 0.75, turn: -0.14, tilt: -0.07, bend: -0.1, eyeL: 0.9, eyeR: 0.9, mx: 0.6, my: 0.55, glow: 0.3, stick: 0.04 }],
			[1.3, { gx: -0.5, gy: 0.75, turn: -0.14, tilt: -0.07, bend: -0.1, eyeL: 0.9, eyeR: 0.9, mx: 0.6, my: 0.55, glow: 1, stick: 0.3, sy: 0.96 }],
			[2.2, { gx: 0.5, gy: 0.75, turn: 0.16, tilt: 0.08, eyeL: 0.9, eyeR: 0.9, mx: 0.6, my: 0.55, glow: 1, stick: 0.3 }]
		]
	};
	export const MOODS = ['happy', 'wink', 'laugh', 'surprised', 'curious', 'proud'] as const;

	let track: Key[] | null = null;
	let loop = false;
	let tt = 0;
	let busy = 0;
	let kick: () => void = () => {};

	/** Play one expression (or a random friendly one, never the last), then rest. Ignored while AI works. */
	export function play(name?: (typeof MOODS)[number]) {
		if (calm() || busy) return;
		const pick = name ?? MOODS.filter((m) => m !== lastMood)[Math.floor(Math.random() * (MOODS.length - 1))];
		lastMood = pick;
		track = TRACKS[pick];
		loop = false;
		tt = 0;
		kick();
	}
	let lastMood = '';

	const ease = (x: number) => x * x * x * (x * (6 * x - 15) + 10); // smootherstep
	function sample(keys: Key[], t: number): Pose {
		const end = keys[keys.length - 1][0];
		if (t >= end) return { ...REST, ...keys[keys.length - 1][1] };
		let i = 0;
		while (i < keys.length - 2 && keys[i + 1][0] <= t) i++;
		const [t0, a] = keys[i],
			[t1, b] = keys[i + 1];
		const k = ease((t - t0) / (t1 - t0));
		const A = { ...REST, ...a },
			B = { ...REST, ...b },
			o = { ...REST };
		for (const n of Object.keys(REST) as (keyof Pose)[]) o[n] = A[n] + (B[n] - A[n]) * k;
		return o;
	}

	$effect(() => {
		const cv = canvas;
		if (!cv) return;
		let dead = false;
		let stopAll = () => {};
		(async () => {
			try {
				const THREE = await import('three');
				const [{ GLTFLoader }, { RoomEnvironment }, { mergeVertices }] = await Promise.all([
					import('three/addons/loaders/GLTFLoader.js'),
					import('three/addons/environments/RoomEnvironment.js'),
					import('three/addons/utils/BufferGeometryUtils.js')
				]);
				if (dead) return;
				const renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: 'low-power' });
				const px = size * ZOOM;
				renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
				renderer.setSize(px, px, false);
				renderer.toneMapping = THREE.ACESFilmicToneMapping;
				renderer.toneMappingExposure = 1.05;
				renderer.outputColorSpace = THREE.SRGBColorSpace;

				const scene = new THREE.Scene();
				const pmrem = new THREE.PMREMGenerator(renderer);
				scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
				scene.environmentIntensity = 0.55;
				pmrem.dispose();
				const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
				camera.position.set(0, 0.38, 3.9);
				camera.lookAt(0, 0.19, 0);

				// studio: warm key from the top left, cool soft fill, pink-tinted rim from behind
				scene.add(new THREE.HemisphereLight(0xffffff, 0x8a6a55, 0.55));
				const key = new THREE.DirectionalLight(0xfff4e6, 2.1);
				key.position.set(-2.2, 3, 3);
				const fill = new THREE.DirectionalLight(0xdfe8ff, 0.55);
				fill.position.set(3, 0.6, 2);
				const rim = new THREE.DirectionalLight(0xffc2e0, 1.6);
				rim.position.set(1.5, 2, -3);
				scene.add(key, fill, rim);

				// shared deformation (squash/stretch/bend/jiggle), applied in world space to every material
				const U = {
					uSq: { value: new THREE.Vector3(1, 1, 1) },
					uBase: { value: FLOOR },
					uBend: { value: 0 },
					uJig: { value: 0 },
					uTime: { value: 0 }
				};
				const patch = (m: T.Material, outline = 0) => {
					const own = { uOutline: { value: outline } };
					m.onBeforeCompile = (sh: T.WebGLProgramParametersWithUniforms) => {
						Object.assign(sh.uniforms, U, own);
						sh.vertexShader = sh.vertexShader
							.replace(
								'void main() {',
								`uniform vec3 uSq;uniform float uBase,uBend,uJig,uTime,uOutline;
vec3 deform(vec3 p){float h=max(p.y-uBase,0.);p.x*=uSq.x;p.z*=uSq.z;p.y=uBase+h*uSq.y;
 p.x+=uBend*h*h;p.x+=uJig*.04*sin(h*10.-uTime*26.)*h;return p;}
void main() {`
							)
							.replace(
								'#include <project_vertex>',
								`vec4 wp=modelMatrix*vec4(transformed,1.);
wp.xyz+=normalize(mat3(modelMatrix)*normal)*uOutline;
wp.xyz=deform(wp.xyz);
vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;`
							);
					};
					m.customProgramCacheKey = () => 'mascot' + (outline ? 'o' : '');
				};

				const gltf = await new GLTFLoader().loadAsync('/mascot/buddy.glb');
				if (dead) return renderer.dispose();
				const model = gltf.scene;
				const part = (n: string) => model.getObjectByName(n)!;
				const small = size < 48;

				// ink outline (inverted hull) round the big shapes, like the flat logo's stroke
				const wpp = (2 * Math.tan((26 * Math.PI) / 360) * 3.9) / px; // world units per CSS pixel
				const outlineMat = new THREE.MeshBasicMaterial({ color: 0x1a1a1a, side: THREE.BackSide });
				patch(outlineMat, wpp * (size >= 80 ? 2.4 : small ? 1.5 : 1.9));
				const seen = new Set<T.Material>();
				model.traverse((o) => {
					const mesh = o as T.Mesh;
					if (!mesh.isMesh) return;
					const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
					for (const m of mats) {
						if (seen.has(m)) continue;
						seen.add(m);
						const s = m as T.MeshStandardMaterial;
						if (s.name === 'sun' || s.name === 'card') s.roughness = 0.32;
						if (s.name === 'glint' || s.name === 'bulb') s.toneMapped = false;
						patch(m);
					}
				});
				for (const n of ['head', 'slate', 'stick', 'boltL', 'boltR', 'capL', 'capR', 'hinge', 'antenna', 'bulb']) {
					const mesh = part(n) as T.Mesh;
					const g = mergeVertices(mesh.geometry.clone().deleteAttribute('normal'), 1e-4);
					g.computeVertexNormals();
					mesh.add(new THREE.Mesh(g, outlineMat));
				}
				if (small) for (const n of ['glintL', 'glintR']) part(n).visible = false;

				// pivots for the posed parts (attach keeps each part where it is)
				const pivotAt = (p: T.Vector3, names: string[]) => {
					const g = new THREE.Group();
					g.position.copy(p);
					model.add(g);
					model.updateMatrixWorld(true);
					for (const n of names) g.attach(part(n));
					return g;
				};
				const box = (n: string) => new THREE.Box3().setFromObject(part(n));
				const stickBox = box('stick');
				const stick = pivotAt(new THREE.Vector3(stickBox.min.x + 0.03, stickBox.min.y, 0), ['stick', 'stickStripes']);
				const eyeL = pivotAt(box('eyeL').getCenter(new THREE.Vector3()), ['eyeL', 'glintL']);
				const eyeR = pivotAt(box('eyeR').getCenter(new THREE.Vector3()), ['eyeR', 'glintR']);
				const mb = box('mouth');
				const mouth = pivotAt(new THREE.Vector3((mb.min.x + mb.max.x) / 2, mb.max.y, mb.max.z), ['mouth', 'tongue']);
				const ab = box('antenna');
				const antenna = pivotAt(new THREE.Vector3((ab.min.x + ab.max.x) / 2, ab.min.y, (ab.min.z + ab.max.z) / 2), ['antenna', 'bulb']);
				const bulb = (part('bulb') as T.Mesh).material as T.MeshStandardMaterial;
				const eyeHome = { l: eyeL.position.clone(), r: eyeR.position.clone() };

				// the whole bot turns, tilts and hops about its bottom
				const bot = new THREE.Group();
				bot.position.y = FLOOR;
				model.position.y = -FLOOR;
				bot.add(model);
				scene.add(bot);

				// contact shadow: a soft dark ellipse under the bot that shrinks and fades as it hops
				const sc = document.createElement('canvas');
				sc.width = sc.height = 64;
				const sx = sc.getContext('2d')!;
				const gr = sx.createRadialGradient(32, 32, 0, 32, 32, 32);
				gr.addColorStop(0, 'rgba(0,0,0,0.5)');
				gr.addColorStop(0.6, 'rgba(0,0,0,0.18)');
				gr.addColorStop(1, 'rgba(0,0,0,0)');
				sx.fillStyle = gr;
				sx.fillRect(0, 0, 64, 64);
				const shadowMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false });
				const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.55), shadowMat);
				shadow.rotation.x = -Math.PI / 2;
				shadow.position.y = FLOOR - 0.005;
				scene.add(shadow);

				// shown pose chases the track's pose on springs (a little overshoot: cartoon follow-through)
				const cur = { ...REST },
					vel = Object.fromEntries(Object.keys(REST).map((k) => [k, 0])) as Pose;
				function apply(p: Pose, time: number) {
					U.uSq.value.set(p.sx, p.sy, p.sz);
					U.uBend.value = p.bend;
					U.uJig.value = p.jig;
					U.uTime.value = time;
					U.uBase.value = FLOOR + p.hop;
					bot.position.y = FLOOR + p.hop;
					bot.rotation.set(0, p.turn, p.tilt);
					stick.rotation.z = p.stick;
					eyeL.scale.set(p.eyes, p.eyes * p.eyeL, p.eyes);
					eyeR.scale.set(p.eyes, p.eyes * p.eyeR, p.eyes);
					eyeL.position.set(eyeHome.l.x + p.gx * 0.045, eyeHome.l.y + p.gy * 0.035, eyeHome.l.z);
					eyeR.position.set(eyeHome.r.x + p.gx * 0.045, eyeHome.r.y + p.gy * 0.035, eyeHome.r.z);
					mouth.scale.set(p.mx, p.my, 1);
					antenna.rotation.z = -p.tilt * 0.8 - p.bend * 0.6;
					bulb.emissiveIntensity = 1 + p.glow * 2.2;
					const lift = Math.max(0, p.hop);
					shadow.scale.set(p.sx * (1 - lift), p.sz * (1 - lift), 1);
					shadowMat.opacity = 1 - lift * 2;
				}

				let raf = 0,
					last = 0,
					time = 0;
				const settled = () =>
					!track && (Object.keys(REST) as (keyof Pose)[]).every((k) => Math.abs(cur[k] - REST[k]) < 0.002 && Math.abs(vel[k]) < 0.01);
				function frame(now: number) {
					const dt = Math.min(0.033, (now - (last || now)) / 1000);
					last = now;
					time += dt;
					let target = REST;
					if (track) {
						tt += dt;
						const end = track[track.length - 1][0];
						if (loop && tt >= end) tt %= end;
						target = sample(track, tt);
						if (!loop && tt >= end) track = null;
					}
					for (const k of Object.keys(REST) as (keyof Pose)[]) {
						vel[k] += ((target[k] - cur[k]) * 220 - vel[k] * 17) * dt;
						cur[k] += vel[k] * dt;
					}
					apply(cur, time);
					renderer.render(scene, camera);
					raf = settled() ? 0 : requestAnimationFrame(frame);
					if (!raf) {
						Object.assign(cur, REST);
						apply(cur, time);
						renderer.render(scene, camera);
					}
				}
				kick = () => {
					if (!raf && !document.hidden) {
						last = 0;
						raf = requestAnimationFrame(frame);
					}
				};

				apply(cur, 0);
				renderer.render(scene, camera);
				onready?.();

				const stopBusy = onAiBusy((n) => {
					const was = busy;
					busy = n;
					if (calm()) return;
					if (n > 0 && !was) {
						track = TRACKS.thinking;
						loop = true;
						tt = 0;
						kick();
					} else if (!n && was && loop) {
						track = null; // springs carry it back to rest
						loop = false;
						kick();
					}
				});
				const vis = () => !document.hidden && (track || !settled()) && kick();
				document.addEventListener('visibilitychange', vis);
				stopAll = () => {
					cancelAnimationFrame(raf);
					stopBusy();
					document.removeEventListener('visibilitychange', vis);
					renderer.dispose();
					renderer.forceContextLoss();
				};
				if (dead) stopAll();
			} catch (e) {
				console.error(e);
				if (!dead) onfail?.();
			}
		})();
		return () => {
			dead = true;
			kick = () => {};
			stopAll();
		};
	});

	const FLOOR = -0.465; // the bottom of the head
	const ZOOM = 1.38; // the canvas is larger than the logo slot: the bot itself fills `size`
</script>

<canvas bind:this={canvas} class="mascot" style:--z="{size * ZOOM}px" style:--pull="{(size - size * ZOOM) / 2}px" aria-hidden="true"></canvas>

<style>
	.mascot {
		display: block;
		width: var(--z);
		height: var(--z);
		margin: var(--pull);
		pointer-events: none;
	}
</style>
