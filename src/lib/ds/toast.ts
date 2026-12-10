// toast(message, { tone, lead }): one shared toast pill (.ds-toast, styled in ds/emojify.css), created on first use.
// lead: a node shown before the text (e.g. a face).
let plain: HTMLElement | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

export function toast(message: string, { tone = 'info', lead }: { tone?: 'info' | 'danger'; lead?: Node } = {}) {
	if (typeof document === 'undefined') return;
	const fresh = !plain;
	if (!plain) {
		plain = document.createElement('div');
		plain.className = 'ds-toast';
		plain.setAttribute('role', 'status');
		document.body.append(plain);
	}
	const t = plain;
	const fill = () => {
		t.dataset.tone = tone;
		t.replaceChildren(...(lead ? [lead, ' '] : []), message);
		t.classList.remove('on');
		void t.offsetWidth; // restart the fade-in when a toast replaces another
		t.classList.add('on');
	};
	// a status region announces changes, not its first content: fill it a frame after it's in the page
	if (fresh) requestAnimationFrame(fill);
	else fill();
	clearTimeout(timer);
	timer = setTimeout(() => t.classList.remove('on'), 2600);
}
