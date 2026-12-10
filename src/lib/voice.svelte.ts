// Voice input for a text box: the browser's own speech to text, or the on-device Whisper model where there is none.
// Live sound-bar levels while it listens. Used by the AI picks page and the title page's mood check.
import { toast } from '#lib/ds/index.js';

/** `onText` gets the words so far (and '' when recording starts); `max` caps their length. */
export function createVoice(onText: (text: string) => void, max: number) {
	const V = $state({ listening: false, bars: Array(32).fill(0.08) as number[], hearing: '', modelPct: -1 });
	// voice input: the browser's own speech to text fills the text (nothing is sent to Gemini); sound V.bars and the orb
	// show the voice while it listens. On phones the mic can't be shared, so there the V.bars follow the speech events
	// instead of a second mic stream (which would starve speech recognition and give no text).
	let stopRec: () => unknown = () => {};
	const phone = typeof navigator !== 'undefined' && /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent);
	async function listen() {
		if (V.listening) return stopRec();
		const W = window as unknown as Record<string, new () => any>;
		const SR = W.SpeechRecognition ?? W.webkitSpeechRecognition;
		if (!SR) return listenWhisper();

		let on = true;
		let done = ''; // finished phrases
		let live = ''; // the phrase being heard now
		let level = 0.08; // the V.bars' target on phones
		let r: any;
		const show = () => onText((done + ' ' + live).replace(/\s+/g, ' ').trim().slice(0, max));
		// one recognition session; phones end it after each pause, so it restarts until stop
		const start = () => {
			r = new SR();
			r.lang = navigator.language;
			r.interimResults = true;
			r.continuous = !phone; // phones repeat words in continuous mode
			r.onresult = (e: any) => {
				live = '';
				for (let i = e.resultIndex; i < e.results.length; i++) {
					const x = e.results[i];
					if (x.isFinal) done += ' ' + x[0].transcript;
					else live += x[0].transcript;
				}
				level = 0.9;
				show();
			};
			r.onspeechstart = () => ((speaking = true), (level = 0.6));
			r.onspeechend = () => (speaking = false);
			r.onerror = (e: any) => {
				const err = String(e?.error ?? '');
				if (err === 'no-speech' || err === 'aborted') return;
				on = false;
				toast(err === 'not-allowed' ? 'Allow the microphone to use voice' : `Voice to text failed (${err})`);
			};
			r.onend = () => {
				live && (done += ' ' + live);
				live = '';
				show();
				if (on) start();
				else finish();
			};
			r.start();
		};

		// the V.bars: a real level from the mic on computers; on phones, the speech events
		let stream: MediaStream | null = null;
		let ctx: AudioContext | null = null;
		let speaking = false;
		let read = () => ((level = Math.max(speaking ? 0.3 : 0.08, level * 0.85)), level * (0.55 + Math.random() * 0.45));
		if (!phone) {
			try {
				stream = await navigator.mediaDevices.getUserMedia({ audio: true });
				ctx = new AudioContext();
				const an = ctx.createAnalyser();
				an.fftSize = 512;
				ctx.createMediaStreamSource(stream).connect(an);
				const buf = new Uint8Array(an.fftSize);
				read = () => {
					an.getByteTimeDomainData(buf);
					let sum = 0;
					for (const v of buf) sum += ((v - 128) / 128) ** 2;
					return Math.min(1, 0.08 + Math.sqrt(sum / buf.length) * 4);
				};
			} catch {
				/* no level: the speech events drive the V.bars */
			}
		}
		let raf = 0,
			last = 0;
		const tick = (t: number) => {
			raf = requestAnimationFrame(tick);
			if (t - last < 70) return; // a new bar every ~70ms, scrolling left like a voice note
			last = t;
			V.bars = [...V.bars.slice(1), Math.max(0.08, read())];
		};
		raf = requestAnimationFrame(tick);

		function finish() {
			cancelAnimationFrame(raf);
			stream?.getTracks().forEach((t) => t.stop());
			ctx?.close();
			V.listening = false;
			V.bars = Array(32).fill(0.08);
		}
		stopRec = () => {
			on = false;
			V.listening = false; // the input comes back now; the last words land in it as recognition ends
			try {
				r?.stop();
			} catch {
				finish();
			}
		};
		onText('');
		V.listening = true;
		try {
			start();
		} catch {
			on = false;
			finish();
			toast("Couldn't start voice to text");
		}
	}
	// no speech recognition in this browser (Firefox on Android): record the clip, then the on-device Whisper model writes it out
	async function listenWhisper() {
		let stream: MediaStream;
		try {
			stream = await navigator.mediaDevices.getUserMedia({ audio: true });
		} catch {
			return toast('Allow the microphone to use voice');
		}
		const { loadWhisper, transcribe } = await import('#lib/whisper.js');
		loadWhisper((p) => (V.modelPct = Math.min(99, Math.round(p * 100))))
			.then(() => (V.modelPct = -1))
			.catch(() => ((V.modelPct = -1), toast("Couldn't download the voice model")));
		const ctx = new AudioContext();
		const an = ctx.createAnalyser();
		an.fftSize = 512;
		ctx.createMediaStreamSource(stream).connect(an);
		const buf = new Uint8Array(an.fftSize);
		let raf = 0,
			last = 0;
		const tick = (t: number) => {
			raf = requestAnimationFrame(tick);
			if (t - last < 70) return;
			last = t;
			an.getByteTimeDomainData(buf);
			let sum = 0;
			for (const v of buf) sum += ((v - 128) / 128) ** 2;
			V.bars = [...V.bars.slice(1), Math.min(1, 0.08 + Math.sqrt(sum / buf.length) * 4)];
		};
		raf = requestAnimationFrame(tick);
		const rec = new MediaRecorder(stream);
		const chunks: Blob[] = [];
		rec.ondataavailable = (e) => chunks.push(e.data);
		rec.onstop = async () => {
			V.hearing = 'Turning voice into text…';
			try {
				const said = (await transcribe(new Blob(chunks, { type: rec.mimeType }))).slice(0, max);
				onText(said);
				if (!said) toast("Didn't catch that. Try again");
			} catch (e) {
				console.warn(e);
				toast("Couldn't turn that into text");
			} finally {
				V.hearing = '';
			}
		};
		stopRec = () => {
			cancelAnimationFrame(raf);
			rec.stop();
			stream.getTracks().forEach((t) => t.stop());
			ctx.close();
			V.listening = false;
			V.bars = Array(32).fill(0.08);
		};
		onText('');
		V.listening = true;
		rec.start();
	}
	return Object.assign(V, { toggle: listen, stop: () => stopRec() });
}
