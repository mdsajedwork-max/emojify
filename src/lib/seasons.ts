// Season tracking for series: which seasons count, and the status that follows from the ticked ones.
// Pure (no imports), so the server, the client and seasons.check.ts all use it.

export type Status = 'planning' | 'ongoing' | 'watched' | 'dropped';
export type Season = { n: number; name: string; episodes: number; aired: boolean };
export type RawSeason = { season_number: number; name: string; episode_count: number; air_date: string | null };

/** TMDB seasons → ours. A season has aired once its first air date has passed and it has episodes. */
export const toSeasons = (r: RawSeason[] = [], today = new Date().toISOString().slice(0, 10)): Season[] =>
	r.map((s) => ({
		n: s.season_number,
		name: s.name,
		episodes: s.episode_count,
		aired: !!s.air_date && s.air_date <= today && s.episode_count > 0
	}));

/** Aired seasons, not counting specials (season 0). Seasons are numbered 1..count. */
export const airedCount = (s: Season[]) => s.filter((x) => x.n > 0 && x.aired).length;

export const allSeasons = (total: number) => Array.from({ length: total }, (_, i) => i + 1);

/** The status of a series with these seasons watched out of `total` aired ones. Dropped stays Dropped. */
export function seasonStatus(watched: number[], total: number, current?: Status): Status {
	if (current === 'dropped') return 'dropped';
	const done = new Set(watched.filter((n) => n >= 1 && n <= total)).size;
	if (!done) return 'planning';
	return done >= total ? 'watched' : 'ongoing';
}

export type Progress = { status: Status; seasons?: number[]; totalSeasons?: number };

/** What to save when a series now has `aired` seasons, or null if nothing changes. */
export function catchUp(s: Progress, aired: number): Partial<Progress> & { newSeason?: true } | null {
	if (aired <= 0) return null;
	// watched before season tracking existed: every season so far counts as watched
	if (!s.seasons) return s.status === 'watched' ? { seasons: allSeasons(aired), totalSeasons: aired } : null;
	if (aired <= (s.totalSeasons ?? 0)) return null;
	const status = seasonStatus(s.seasons, aired, s.status);
	return { totalSeasons: aired, status, ...(s.status === 'watched' && status === 'ongoing' && { newSeason: true as const }) };
}

/** What of a series was watched, e.g. "S1–S2, S3 (4 eps)": full seasons, then part-watched ones. '' if nothing. */
export function seenText(seasons: number[], eps: Record<string, number[]> = {}): string {
	const full = [...new Set(seasons.filter((n) => n > 0))].sort((a, b) => a - b);
	const parts: string[] = [];
	for (let i = 0; i < full.length; ) {
		let j = i;
		while (j + 1 < full.length && full[j + 1] === full[j] + 1) j++;
		parts.push(i === j ? `S${full[i]}` : `S${full[i]}–S${full[j]}`);
		i = j + 1;
	}
	const part = Object.entries(eps)
		.map(([k, v]) => [Number(k), v.length] as const)
		.filter(([n, c]) => n > 0 && c && !full.includes(n))
		.sort((a, b) => a[0] - b[0]);
	for (const [n, c] of part) parts.push(`S${n} (${c} ep${c > 1 ? 's' : ''})`);
	return parts.join(', ');
}
