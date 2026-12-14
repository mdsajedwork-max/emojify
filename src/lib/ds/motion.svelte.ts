// Motion + color-mode preferences for this browser (kept in localStorage; app.html applies them before the app loads).
const KEY = 'emojify:prefs';
export type Mode = 'light' | 'dark' | 'system';
type Prefs = { effects: boolean; autoplay: boolean; mode: Mode; bot: boolean };
const DEFAULTS: Prefs = { effects: true, autoplay: true, mode: 'system', bot: true };

function read(): Prefs {
	try {
		// only known keys: older saves also carry theme/picked (the removed Anime theme and picker), dropped here
		const { effects, autoplay, mode, bot } = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
		return { effects, autoplay, mode, bot };
	} catch {
		return { ...DEFAULTS };
	}
}

/** effects: animations. autoplay: the trending carousel moves on its own.
 *  mode: the color mode. bot: the logo bot pops out on idle (IdleBot). */
export const prefs = $state<Prefs>(typeof window === 'undefined' ? { ...DEFAULTS } : read());

/** The OS asks for dark; tracked so 'system' mode follows it live. */
let osDark = $state(typeof window !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches);

$effect.root(() => {
	if (typeof window !== 'undefined') {
		matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => (osDark = e.matches));
	}
	$effect(() => {
		const p: Prefs = { effects: prefs.effects, autoplay: prefs.autoplay, mode: prefs.mode, bot: prefs.bot };
		try {
			localStorage.setItem(KEY, JSON.stringify(p));
		} catch {
			// storage blocked: the choice lasts for this visit
		}
		const d = document.documentElement.dataset;
		d.fx = p.effects ? 'on' : 'off';
		d.mode = p.mode === 'system' ? (osDark ? 'dark' : 'light') : p.mode;
		// the phone's status bar matches the top bar (--sk-card) in this mode
		document.querySelector<HTMLMetaElement>('meta[name=theme-color]')?.setAttribute('content', d.mode === 'dark' ? '#1e1e1e' : '#ffffff');
	});
});

/** Keep things still: the system asks for reduced motion, or effects are turned off here. */
export const calm = () => !prefs.effects || matchMedia('(prefers-reduced-motion: reduce)').matches;
