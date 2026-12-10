// Hero carousel behavior, shared by every theme's HeroCarousel: scroll to a slide, track the current one,
// gentle autoplay that stops on any interaction and never runs with reduced motion or when turned off.
import { calm, prefs } from '#lib/ds/motion.svelte.js';

export class Carousel {
	track = $state<HTMLElement>();
	index = $state(0);
	auto = $state(true);

	constructor(private count: () => number) {
		$effect(() => {
			if (!this.auto || !prefs.autoplay || this.count() < 2 || calm()) return;
			// offsetParent is null while the page is hidden (e.g. kept mounted behind a navigation skeleton)
			const t = setInterval(() => this.track?.offsetParent && this.go(this.index + 1), 5000);
			return () => clearInterval(t);
		});
	}

	go(i: number, smooth = true) {
		if (!this.track) return;
		const n = this.count();
		const slide = this.track.children[((i % n) + n) % n] as HTMLElement;
		this.track.scrollTo({ left: slide.offsetLeft - this.track.offsetLeft, behavior: smooth ? 'smooth' : 'instant' });
	}
	stop = () => (this.auto = false);
	onscroll = () => {
		if (!this.track) return;
		const w = (this.track.children[0] as HTMLElement).offsetWidth;
		this.index = Math.round(this.track.scrollLeft / w);
	};
}
