// "Will I like it?": Gemini reads the person's list and the title, searches the web for what the community says,
// and answers spoiler-free. Answers are kept per title for this tab.
import { list, type Saved } from "./list.svelte";
import { profile, sameTitle, type AiKind } from "./taste";
import { lookup, suggest } from "./aipicks";
import { AiError, ask } from "./gemini";
import { aiKey } from "./aikey.svelte";
import { auth } from "./firebase.svelte";
import type { Details, Title } from "./server/tmdb";

/** A title to watch first (earlier in the same story). `title`: its TMDB match, when found. */
export type Prereq = { name: string; year?: number; type: AiKind; why: string; title?: Title };

export type Fit = {
  verdict: "yes" | "maybe" | "no";
  /** 1-10: how likely they enjoy it */
  score: number;
  summary: string;
  /** why it fits this person, from their own list */
  likes: string[];
  /** what might not work for them */
  cautions: string[];
  /** what viewers and critics say, in a sentence or two */
  community: string;
  /** what to watch before this one, in watch order (all of them: the page hides the ones already watched) */
  before: Prereq[];
};

const SCHEMA = {
  type: "object",
  properties: {
    verdict: { type: "string", enum: ["yes", "maybe", "no"] },
    score: { type: "integer" },
    summary: { type: "string" },
    likes: { type: "array", items: { type: "string" } },
    cautions: { type: "array", items: { type: "string" } },
    community: { type: "string" },
    before: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          year: { type: "integer" },
          type: { type: "string", enum: ["movie", "tv", "anime"] },
          why: { type: "string" },
        },
        required: ["name", "type", "why"],
      },
    },
  },
  required: ["verdict", "score", "summary", "likes", "cautions", "community", "before"],
};

const str = (v: unknown, max: number) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";
const strs = (v: unknown) =>
  Array.isArray(v)
    ? v
        .map((x) => str(x, 200))
        .filter(Boolean)
        .slice(0, 4)
    : [];

export function fitOf(raw: unknown): Fit {
  const r = (raw ?? {}) as Record<string, unknown>;
  const verdict =
    r.verdict === "yes" || r.verdict === "no" ? r.verdict : "maybe";
  const score = Math.min(10, Math.max(1, Math.round(Number(r.score) || 5)));
  return {
    verdict,
    score,
    summary: str(r.summary, 400),
    likes: strs(r.likes),
    cautions: strs(r.cautions),
    community: str(r.community, 400),
    before: (Array.isArray(r.before) ? r.before : [])
      .map((b) => b as Record<string, unknown>)
      .filter((b) => str(b?.name, 200) && ["movie", "tv", "anime"].includes(String(b.type)))
      .slice(0, 10)
      .map((b) => ({
        name: str(b.name, 200),
        type: b.type as AiKind,
        why: str(b.why, 160),
        ...(Number.isInteger(b.year) && { year: b.year as number }),
      })),
  };
}

export function fitPrompt(
  t: Pick<Details, "name" | "year" | "kind" | "genres" | "overview">,
  taste: string,
): string {
  return [
    `Decide whether this person will enjoy "${t.name}" (${t.year || "year unknown"}, ${t.kind}; genres: ${t.genres.join(", ") || "unknown"}).`,
    `Official synopsis: ${t.overview || "none"}`,
    "Search the web for what viewers and critics say about it (reviews, community discussion, ratings) and compare that with their taste below.",
    "STRICTLY NO SPOILERS: never mention plot twists, deaths, endings, reveals or events past the first episode or the first act. Talk about tone, pacing, themes, style and quality only.",
    'Answer in plain, friendly English, speaking to them as "you". Keep it short: summary 1-2 sentences, at most 3 short points each for likes and cautions, community 1-2 sentences.',
    "verdict: yes (likely to enjoy), maybe, or no. score: 1-10 for how likely they enjoy it.",
    `before: the titles someone must watch before "${t.name}" to follow it: earlier films, seasons' parent series or prequels in the same continuity that its story builds on, in watch order. Only real, required ones (not optional spin-offs or loosely related titles). Empty if it stands on its own or is the first. why: under 15 words, no spoilers.`,
    taste
      ? `Their list (with their ratings out of 10):\n${taste}`
      : "Their list is empty: judge from general quality and what the community says, and say so.",
  ].join("\n\n");
}

// Answers are kept on the device for a day per account and title (a new visit doesn't ask again); signing out removes them
const DAY_MS = 24 * 60 * 60 * 1000;
const FIT_KEY = "fit:";
const fitKey = (k: string) => `${FIT_KEY}${auth.currentUser?.uid ?? "-"}:${k}`;
const cache = {
  get(k: string): Fit | undefined {
    try {
      const v = JSON.parse(localStorage.getItem(fitKey(k)) ?? "null") as { at: number; fit: Fit } | null;
      if (v && Date.now() - v.at < DAY_MS) return v.fit;
      if (v) localStorage.removeItem(fitKey(k));
    } catch {
      /* no storage: ask again */
    }
  },
  set(k: string, fit: Fit) {
    try {
      localStorage.setItem(fitKey(k), JSON.stringify({ at: Date.now(), fit }));
    } catch {
      /* storage full or blocked: fine, it's a cache */
    }
  },
};
/** Removes every kept fit answer from this device (sign-out). */
export function clearFits() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(FIT_KEY)) localStorage.removeItem(k);
  } catch {
    /* nothing kept */
  }
}
let noSearch = false;
const OTHER = (m: string) =>
  m.includes("lite")
    ? "models/gemini-flash-latest"
    : "models/gemini-flash-lite-latest";
export const cachedFit = (t: Pick<Details, "type" | "id">) =>
  cache.get(`${t.type}-${t.id}`);

/** Throws AiError (see gemini.ts). */
export async function askFit(t: Details): Promise<Fit> {
  const k = `${t.type}-${t.id}`;
  const hit = cache.get(k);
  if (hit) return hit;
  const raw = await runChain(fitPrompt(t, profile(list.items)), SCHEMA, true);
  const fit = fitOf(raw);
  // match the prerequisites on TMDB in one request to our server (no extra AI call); a failed lookup keeps the names
  if (fit.before.length) {
    const lists = await lookup(fit.before).catch(() => [] as Title[][]);
    fit.before = fit.before
      .map((b, i) => {
        const m = lists[i]?.find((x) => sameTitle(b, x));
        return m ? { ...b, title: m } : b;
      })
      .filter((b) => !b.title || b.title.id !== t.id || b.title.type !== t.type);
  }
  cache.set(k, fit);
  return fit;
}

const fatal = (e: unknown) =>
  e instanceof AiError && (e.kind === "rejected" || e.kind === "offline");
/** One AI answer with the fallbacks: web search first (when `search`), then the model's own knowledge, then the other
 *  Gemini model (each model has its own free quota). A refused search isn't tried again this visit: the free tier's
 *  search quota is small. Backup key only: one plain request. Throws AiError. */
export async function runChain(p: string, schema: object, search: boolean): Promise<unknown> {
  const plain = p.replace("Search the web for", "From what you know of");
  const tries: (() => Promise<unknown>)[] = !aiKey.key
    ? [() => suggest(plain, schema, { temperature: 0.3 })]
    : [
        ...(noSearch || !search
          ? []
          : [() => suggest(p, schema, { search: true, temperature: 0.3, timeoutMs: 30_000 })]),
        () => suggest(plain, schema, { temperature: 0.3 }),
        () => ask(aiKey.key, OTHER(aiKey.model), plain, schema, { temperature: 0.3 }),
      ];
  for (const [i, run] of tries.entries()) {
    try {
      return await run();
    } catch (e) {
      if (fatal(e) || i === tries.length - 1) throw e;
      if (i === 0 && search && !noSearch) noSearch = true;
      console.warn("ai: falling back", e);
    }
  }
}

const NO_SPOILERS =
  "STRICTLY NO SPOILERS: never mention plot twists, deaths, endings, reveals or events past the first episode or the first act. Talk about tone, pacing, themes, style and quality only.";
const tasteLine = (taste: string) =>
  taste
    ? `Their list (with their ratings out of 10):\n${taste}`
    : "Their list is empty: judge from general quality and what the community says, and say so.";

// ---- "Good for my mood now?"
export type MoodFit = { verdict: "yes" | "maybe" | "no"; score: number; why: string; better: string };
const MOOD_SCHEMA = {
  type: "object",
  properties: {
    verdict: { type: "string", enum: ["yes", "maybe", "no"] },
    score: { type: "integer" },
    why: { type: "string" },
    better: { type: "string" },
  },
  required: ["verdict", "score", "why", "better"],
};
export function moodOf(raw: unknown): MoodFit {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    verdict: r.verdict === "yes" || r.verdict === "no" ? r.verdict : "maybe",
    score: Math.min(10, Math.max(1, Math.round(Number(r.score) || 5))),
    why: str(r.why, 400),
    better: str(r.better, 200),
  };
}
/** Whether this title suits the person's mood right now. Never reused: moods change. Throws AiError. */
export async function askMood(t: Details, mood: string, feelings: string[]): Promise<MoodFit> {
  const p = [
    `Decide whether "${t.name}" (${t.year || "year unknown"}, ${t.kind}; genres: ${t.genres.join(", ") || "unknown"}) suits how this person feels RIGHT NOW.`,
    `Official synopsis: ${t.overview || "none"}`,
    `Their mood, in their words: ${mood.trim() || "(not written)"}`,
    feelings.length ? `Feelings they picked: ${feelings.join(", ")}` : "",
    "Weigh its tone, pacing, intensity, length and emotional weight against that mood, and their taste below.",
    NO_SPOILERS,
    'Answer in plain, friendly English, speaking to them as "you". verdict: yes (a good pick right now), maybe, or no. score: 1-10 for how well it fits this mood. why: 1-2 short sentences. better: if the verdict is not yes, the mood or moment it would suit better (under 15 words); otherwise empty.',
    tasteLine(profile(list.items)),
  ]
    .filter(Boolean)
    .join("\n\n");
  return moodOf(await runChain(p, MOOD_SCHEMA, false));
}

// ---- "Compare with…"
export type Compare = { winner: "a" | "b" | "tie"; scoreA: number; scoreB: number; summary: string; aWins: string[]; bWins: string[] };
const COMPARE_SCHEMA = {
  type: "object",
  properties: {
    winner: { type: "string", enum: ["a", "b", "tie"] },
    scoreA: { type: "integer" },
    scoreB: { type: "integer" },
    summary: { type: "string" },
    aWins: { type: "array", items: { type: "string" } },
    bWins: { type: "array", items: { type: "string" } },
  },
  required: ["winner", "scoreA", "scoreB", "summary", "aWins", "bWins"],
};
const score = (v: unknown) => Math.min(10, Math.max(1, Math.round(Number(v) || 5)));
const three = (v: unknown) => strs(v).slice(0, 3);
export function compareOf(raw: unknown): Compare {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    winner: r.winner === "a" || r.winner === "b" ? r.winner : "tie",
    scoreA: score(r.scoreA),
    scoreB: score(r.scoreB),
    summary: str(r.summary, 400),
    aWins: three(r.aWins),
    bWins: three(r.bWins),
  };
}
const compared = new Map<string, Compare>();
const pairKey = (a: Pick<Title, "type" | "id">, b: Pick<Title, "type" | "id">) =>
  [`${a.type}-${a.id}`, `${b.type}-${b.id}`].sort().join("|");
/** A saved comparison of this pair (either order), or undefined. */
export function cachedCompare(a: Pick<Title, "type" | "id">, b: Pick<Title, "type" | "id">): Compare | undefined {
  const c = compared.get(pairKey(a, b));
  if (!c) return;
  // saved the other way round: swap the sides
  const flipped = `${a.type}-${a.id}` > `${b.type}-${b.id}`;
  return flipped ? { ...c, winner: c.winner === "a" ? "b" : c.winner === "b" ? "a" : "tie", scoreA: c.scoreB, scoreB: c.scoreA, aWins: c.bWins, bWins: c.aWins } : c;
}
/** Which of the two suits this person more. Reused per pair for the visit. Throws AiError. */
export async function askCompare(a: Details, b: Title): Promise<Compare> {
  const hit = cachedCompare(a, b);
  if (hit) return hit;
  const p = [
    `Compare two titles for this person: A is "${a.name}" (${a.year || "year unknown"}, ${a.kind}; genres: ${a.genres.join(", ") || "unknown"}; synopsis: ${a.overview || "none"}). B is "${b.name}" (${b.year || "year unknown"}, ${b.type}).`,
    "Search the web for what viewers and critics say about each, and compare both with their taste below.",
    NO_SPOILERS,
    'Answer in plain, friendly English, speaking to them as "you". winner: a, b or tie (which suits them more). scoreA, scoreB: 1-10 for how likely they enjoy each. summary: 1-2 sentences. aWins, bWins: at most 3 short points each on where that title is the better pick (for example tone, pacing, length, rewatch value).',
    tasteLine(profile(list.items)),
  ].join("\n\n");
  const c = compareOf(await runChain(p, COMPARE_SCHEMA, true));
  // stored in sorted order, so either order finds it
  const flipped = `${a.type}-${a.id}` > `${b.type}-${b.id}`;
  compared.set(pairKey(a, b), flipped ? { ...c, winner: c.winner === "a" ? "b" : c.winner === "b" ? "a" : "tie", scoreA: c.scoreB, scoreB: c.scoreA, aWins: c.bWins, bWins: c.aWins } : c);
  return c;
}

// ---- taste match with another person (their profile): what you share and where you differ. From the two lists only
// (no web search); reused per person for the visit.
export type Match = { score: number; summary: string; common: string[]; differ: string[]; together: string[] };
const MATCH_SCHEMA = {
  type: "object",
  properties: {
    score: { type: "integer" },
    summary: { type: "string" },
    common: { type: "array", items: { type: "string" } },
    differ: { type: "array", items: { type: "string" } },
    together: { type: "array", items: { type: "string" } },
  },
  required: ["score", "summary", "common", "differ", "together"],
};
export function matchOf(raw: unknown): Match {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    score: Math.min(100, Math.max(0, Math.round(Number(r.score) || 0))),
    summary: str(r.summary, 400),
    common: strs(r.common),
    differ: strs(r.differ),
    together: strs(r.together).slice(0, 3),
  };
}
const matched = new Map<string, Match>();
export const cachedMatch = (uid: string) => matched.get(uid);
/** How your taste matches `name`'s (their shared list). Throws AiError. */
export async function askMatch(uid: string, name: string, theirs: Saved[]): Promise<Match> {
  const hit = matched.get(uid);
  if (hit) return hit;
  const p = [
    `Compare the movie, TV and anime taste of two people: the person you're talking to ("you") and ${name}.`,
    `Use only the two lists below (ratings out of 10). Answer in plain, friendly English, speaking to them as "you" and calling the other person ${name}.`,
    `score: 0-100, how well your tastes match. summary: 1-2 sentences. common: at most 4 short points on what you both enjoy (genres, tones, titles). differ: at most 4 short points on where your tastes part ways. together: up to 3 titles from either list that would suit you both to watch together next (ones at least one of you hasn't watched).`,
    NO_SPOILERS,
    `Your list:\n${profile(list.items) || "(empty)"}`,
    `${name}'s list:\n${profile(theirs) || "(empty)"}`,
  ].join("\n\n");
  const m = matchOf(await runChain(p, MATCH_SCHEMA, false));
  matched.set(uid, m);
  return m;
}
