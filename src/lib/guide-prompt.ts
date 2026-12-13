// The guide prompt, as fixed sections. Pure (no imports) so guide-prompt.check.ts can run it under node.
export const ABOUT_MAX = 500;
export const FEEDBACK_MAX = 300;

export type GuidePromptInput = {
	name: string;
	about?: string;
	start?: { name: string; year: string; type: 'movie' | 'tv' } | null;
	known?: string[];
	feedback?: string;
	/** the guide check: also name the titles a viewer can skip (answer is an object, see OUTPUT) */
	skippable?: boolean;
};

export const CATEGORIES = ['film', 'live-action series', 'animated series', 'tv film or special', 'short', 'other'] as const;

/** One prompt for build, add, recheck and refresh. No cap on how many titles: recall comes first. */
export function guidePrompt(input: GuidePromptInput): string {
	const about = (input.about ?? '').trim().slice(0, ABOUT_MAX);
	const feedback = (input.feedback ?? '').trim().slice(0, FEEDBACK_MAX);
	const s = input.start;
	const sections = [
		`ROLE\nYou are a film and TV archivist building a complete watch list for one franchise. Completeness matters most: a missing title is worse than an extra one the user can untick.`,
		`FRANCHISE\n"${input.name}"` +
			(s ? `\nExample title from it (not necessarily the first): "${s.name}" (${s.year || 'year unknown'}), a ${s.type === 'tv' ? 'series' : 'movie'}.` : ''),
		about && `USER RULES (these override the defaults below)\n"${about}"`,
		`RESEARCH\nBefore answering, search the web: the encyclopedia "List of ${input.name} films" and "List of ${input.name} television series" pages, the franchise's fan wiki, and community watch-order guides. Trust these lists over memory.`,
		`INCLUDE (by default)\nTheatrical films, live-action series, animated series, TV films, specials, spin-offs and prequels in the same continuity, including announced titles that already have a release year.`,
		`EXCLUDE (by default)\nDocumentaries, making-ofs, video games, fan films, parodies, and unrelated remakes or reboots outside the continuity.`,
		`CHECKLIST\nGo through every category (${CATEGORIES.join(', ')}) and every era, from the earliest release to the newest, before answering. Don't stop early.`,
		input.known?.length && `ALREADY HAVE (do not repeat)\n${input.known.join('; ')}`,
		feedback && `FEEDBACK (the user checked the earlier list)\n"${feedback}"\nFind the titles that are still missing.`,
		input.skippable &&
			`SKIPPABLE\nAlso decide which titles (from ALREADY HAVE and your new ones) a viewer can skip without missing anything the main story needs later: one-off side stories, holiday specials, shorts, spin-offs no later entry builds on. Only clear cases; core entries are never skippable.`,
		input.skippable
			? `OUTPUT\nA JSON object. "titles": the new titles, one entry per film and one per series (not per season or episode), each with the official English title, the first release year, "movie" or "tv", and its category. "skippable": the skippable titles, each written exactly as "Title (year)".`
			: `OUTPUT\nA JSON array. One entry per film and one per series (not per season or episode). Each: the official English title, the first release year, "movie" or "tv", and its category.`
	];
	return sections.filter(Boolean).join('\n\n');
}
