// On-device speech to text (Whisper tiny, English) for browsers without their own speech recognition.
// The model and the ONNX runtime are served by this app (static/models, static/ort): nothing leaves the device.
// Loaded on first use only; the browser caches the ~40 MB model after that.
const MODEL = 'onnx-community/whisper-tiny.en';

let asr: Promise<(audio: Float32Array) => Promise<unknown>> | null = null;

/** Starts loading the model (call when recording starts, so it's ready by stop). `onProgress` gets 0..1 while downloading. */
export function loadWhisper(onProgress?: (p: number) => void) {
	asr ??= (async () => {
		const { pipeline, env } = await import('@huggingface/transformers');
		env.allowRemoteModels = false;
		env.allowLocalModels = true;
		env.localModelPath = '/models/';
		const wasm = env.backends.onnx.wasm;
		if (wasm) wasm.wasmPaths = '/ort/';
		const loaded = new Map<string, [number, number]>();
		return (await pipeline('automatic-speech-recognition', MODEL, {
			dtype: 'q8',
			device: 'wasm',
			progress_callback: (e: { status: string; file?: string; loaded?: number; total?: number }) => {
				if (e.status !== 'progress' || !e.file || !e.total) return;
				loaded.set(e.file, [e.loaded ?? 0, e.total]);
				let a = 0,
					b = 0;
				for (const [l, t] of loaded.values()) (a += l), (b += t);
				onProgress?.(a / b);
			}
		})) as unknown as (audio: Float32Array) => Promise<unknown>;
	})().catch((e) => {
		asr = null; // try again next time
		throw e;
	});
	return asr;
}

/** The recorded clip as text. */
export async function transcribe(clip: Blob): Promise<string> {
	const run = await loadWhisper();
	// Whisper wants 16 kHz mono
	const ctx = new AudioContext({ sampleRate: 16000 });
	try {
		const audio = await ctx.decodeAudioData(await clip.arrayBuffer());
		const out = (await run(audio.getChannelData(0))) as { text?: string };
		return String(out?.text ?? '').trim();
	} finally {
		ctx.close();
	}
}
