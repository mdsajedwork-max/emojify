// The person's own Gemini API key and the model picked for it, kept in this browser only: never in Firestore,
// on our server or in the code. Cleared on sign-out (AccountSheet). Storage blocked: it lasts for this visit.
import { setSpare, type Spare } from './gemini';

const STORE = 'emojify:gemini';
const SPARE = 'emojify:ai-backup';
type AiKey = { key: string; model: string };
const EMPTY: AiKey = { key: '', model: '' };

function read(store = STORE): AiKey {
	try {
		const v = JSON.parse(localStorage.getItem(store) ?? 'null');
		if (typeof v?.key === 'string' && v.key && typeof v.model === 'string' && v.model) return { key: v.key, model: v.model };
	} catch {
		// unreadable or blocked: no key
	}
	return { ...EMPTY };
}

export const aiKey = $state<AiKey>(typeof window === 'undefined' ? { ...EMPTY } : read());

export function setAiKey(key: string, model: string) {
	Object.assign(aiKey, { key, model });
	try {
		localStorage.setItem(STORE, JSON.stringify({ key, model }));
	} catch {
		// storage blocked
	}
}

export function clearAiKey() {
	Object.assign(aiKey, EMPTY);
	try {
		localStorage.removeItem(STORE);
	} catch {
		// storage blocked
	}
}

// The backup key (Groq, OpenAI or OpenRouter): same rules. ask() falls back to it when Gemini fails.
export const spareKey = $state<Spare>(typeof window === 'undefined' ? { ...EMPTY } : read(SPARE));
setSpare(spareKey);

export function setSpareKey(key: string, model: string) {
	Object.assign(spareKey, { key, model });
	setSpare(spareKey);
	try {
		localStorage.setItem(SPARE, JSON.stringify({ key, model }));
	} catch {
		// storage blocked
	}
}

export function clearSpareKey() {
	Object.assign(spareKey, EMPTY);
	setSpare(null);
	try {
		localStorage.removeItem(SPARE);
	} catch {
		// storage blocked
	}
}

/** Any AI key on this device: Gemini, or the backup alone (ask() then goes straight to it). */
export const hasAi = () => !!(aiKey.key || spareKey.key);
