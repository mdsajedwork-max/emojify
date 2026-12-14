<!-- Emojify mascot: the logo as a 3D cartoon buddy bot (model: scripts/mascot/buddy.sculta, built with Sculta to
     static/mascot/buddy.glb). Rendered with three.js: studio key/fill/rim lights, soft reflections, a dark outline
     like the flat logo, and a contact shadow. Expressions squash, stretch, bend and jiggle the whole bot and pose its
     parts (clapper, eyes, mouth, antenna). It draws only while an expression plays: `play()` runs one, and while any
     AI request runs (onAiBusy) it loops "thinking". At rest it is one still frame. With reduced motion, rest only. -->
<script lang="ts">
	import type * as T from 'three';
	import { onAiBusy } from '#lib/gemini.js';
	// hashed URL: a tab still running an older build keeps loading the props that build knows about
	import propsUrl from '#lib/mascot/props.glb?url';
	import { calm } from '#lib/ds/motion.svelte.js';
	import { REST, type Pose, type Key } from '#lib/mascot/pose.js';
	import { EXPRESSIONS, MOODS } from '#lib/mascot/index.js';

	// props: also load src/lib/mascot/props.glb (armour, hammer) for the reference moves; only the idle bot needs it
	let { size = 64, props = false, onready, onfail }: { size?: number; props?: boolean; onready?: () => void; onfail?: () => void } = $props();
	let canvas = $state<HTMLCanvasElement>();

	// expressions come from the library in #lib/mascot/expressions (one file each; add a file to add one)

	let track: Key[] | null = null;
	let loop = false;
	let tt = 0;
	let busy = 0;
	let kick: () => void = () => {};

	/** Play one expression (or a random friendly one, never the last), then rest. Ignored while AI works. */
	export function play(name?: string) {
		if (calm() || busy) return;
		const pick = name ?? MOODS.filter((m) => m !== lastMood)[Math.floor(Math.random() * (MOODS.length - 1))];
		lastMood = pick;
		track = EXPRESSIONS[pick] ?? null;
		if (!track) return;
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
					uTime: { value: 0 },
					uGreen: { value: 0 }
				};
				const patch = (m: T.Material, outline = 0) => {
					const own = { uOutline: { value: outline }, uInk: { value: outline ? 1 : 0 } };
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
						// (own uniforms here: one declared in both stages at different default precisions fails to link on
						// phones, so the fragment stage never shares uOutline)
						// Hulk: shade toward green by brightness, so dark parts (eyes, mouth) stay dark; not the outline
						sh.fragmentShader =
							'uniform float uGreen,uInk;\n' +
							sh.fragmentShader.replace(
								'#include <color_fragment>',
								`#include <color_fragment>
if(uInk<.5){float l=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.08,.5,.04)*l*1.35,uGreen);}`
							);
					};
					m.customProgramCacheKey = () => 'mascot' + (outline ? 'o' : '');
				};

				const loader = new GLTFLoader();
				const [gltf, extra] = await Promise.all([loader.loadAsync('/mascot/buddy.glb'), props ? loader.loadAsync(propsUrl) : null]);
				if (dead) return renderer.dispose();
				const model = gltf.scene;
				// props are modelled in the bot's own frame: they join the model as parts (and get the same deformation)
				if (extra) model.add(...extra.scene.children);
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
						if (s.name === 'glint' || s.name === 'bulb' || s.name === 'alienGreen') s.toneMapped = false;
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
				const stick = pivotAt(new THREE.Vector3(stickBox.min.x + 0.03, stickBox.min.y, 0), ['stick', 'stickStripes', ...(extra ? ['hammerHead', 'hammerHandle', 'watchBand', 'watchDial', 'watchFace', 'watchGlass'] : [])]);
				const eyeL = pivotAt(box('eyeL').getCenter(new THREE.Vector3()), ['eyeL', 'glintL']);
				const eyeR = pivotAt(box('eyeR').getCenter(new THREE.Vector3()), ['eyeR', 'glintR']);
				const mb = box('mouth');
				const mouth = pivotAt(new THREE.Vector3((mb.min.x + mb.max.x) / 2, mb.max.y, mb.max.z), ['mouth', 'tongue']);
				const ab = box('antenna');
				const antenna = pivotAt(new THREE.Vector3((ab.min.x + ab.max.x) / 2, ab.min.y, (ab.min.z + ab.max.z) / 2), ['antenna', 'bulb']);
				const bulb = (part('bulb') as T.Mesh).material as T.MeshStandardMaterial;
				const eyeHome = { l: eyeL.position.clone(), r: eyeR.position.clone() };
				// armour pieces fly in from these offsets (back, sides, face, then the eye slits), one after another
				const arm = extra
					? (
							[
								['armBack', [0, 1.4, -1.2], 0],
								['armL', [-1.6, 0.4, 0], 1.2],
								['armR', [1.6, 0.4, 0], -1.2],
								['armFace', [0, 0.3, 2.2], 0],
								['armEyes', [0, 0.3, 2.2], 0]
							] as const
						).map(([n, from, spin]) => ({ o: part(n), home: part(n).position.clone(), from: new THREE.Vector3(...from), spin }))
					: [];
				const slit = extra ? ((part('armEyes') as T.Mesh).material as T.MeshStandardMaterial) : null;
				if (slit) slit.toneMapped = false;
				const hammer = extra ? [part('hammerHead'), part('hammerHandle')] : [];
				const watch = extra ? ['watchBand', 'watchDial', 'watchFace', 'watchGlass'].map(part) : [];
				const alien = extra ? ['alien', 'alienEye', 'alienPupil', 'alienLines', 'alienBadge', 'alienBadgeGlass'].map(part) : [];
				const brows = extra ? [part('browL'), part('browR')] : [];
				const face = ['glintL', 'glintR', 'mouth', 'tongue', 'cheekL', 'cheekR'].map(part); // would poke through the alien shell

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
					U.uGreen.value = Math.min(1, Math.max(0, p.green));
					arm.forEach((a, i) => {
						const k = Math.min(1, Math.max(0, (p.suit - i * 0.13) / 0.48));
						const e = 1 - (1 - k) ** 3;
						a.o.visible = k > 0.001;
						a.o.position.copy(a.home).addScaledVector(a.from, 1 - e);
						a.o.rotation.z = a.spin * (1 - e);
					});
					if (slit) slit.emissiveIntensity = 0.6 + p.glow * 2.5;
					for (const h of hammer) h.visible = p.hammer > 0.5;
					for (const w of watch) w.visible = p.watch > 0.5;
					const a = Math.max(0, p.alien);
					for (const o of alien) {
						o.visible = a > 0.02;
						o.scale.setScalar(a); // modelled round the head's centre, so it grows out of the head
					}
					for (const f of face) f.visible = a < 0.3 && (!small || !f.name.startsWith('glint'));
					for (const b of brows) b.visible = p.frown > 0.3;
					eyeL.rotation.z = -p.frown * 0.5;
					eyeR.rotation.z = p.frown * 0.5;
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
						if (!loop && tt >= end) {
							track = null;
							// an expression may end a full spin round (turn 2π): same look, so drop the whole turns
							// instead of spinning back
							cur.turn -= Math.round(cur.turn / (2 * Math.PI)) * 2 * Math.PI;
						}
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
						track = EXPRESSIONS.thinking;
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
