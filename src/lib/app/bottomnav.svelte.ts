// Bottom nav behavior, shared by every theme's BottomNav: the tabs, which one is on, tap counting (replays the icon's
// animation), and a navigation that survives a client router that never starts.
import { goto } from '$app/navigation';
import { navigating, page } from '$app/state';
import type { IconName } from '#lib/app/NavIcon.svelte';

export const links: { href: string; label: string; icon: IconName }[] = [
	{ href: '/home', label: 'Home', icon: 'home' },
	{ href: '/ai', label: 'AI picks', icon: 'ai' },
	{ href: '/my-list', label: 'My List', icon: 'list' },
	{ href: '/social', label: 'Social', icon: 'globe' }
];

/** Call during component init. */
export function bottomNav() {
	// taps per tab: the icon is keyed on it, so each tap replays its animation
	const taps = $state<Record<string, number>>({});
	// the tab you tapped lights up at once, not when its page has loaded
	const path = $derived(navigating.to?.url.pathname ?? page.url.pathname);

	function go(e: MouseEvent, href: string) {
		taps[href] = (taps[href] ?? 0) + 1;
		if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		if (page.url.pathname === href && !page.url.search) return scrollTo({ top: 0, behavior: 'smooth' });
		goto(href).catch(() => location.assign(href));
		// ponytail: safety net for a client router that never starts (seen on Android Firefox). Full load if nothing moved.
		setTimeout(() => {
			if (location.pathname !== href && !navigating.to) location.assign(href);
		}, 1200);
	}

	return { taps, go, isOn: (href: string) => path === href || path.startsWith(href + '/') };
}
