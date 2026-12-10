// Merging a joining account's list into the owner's (linked accounts). Pure, so merge.check.ts can test it.
// A side is: list docs and review docs by `${type}-${id}`, plus its folders.

type Stamp = { toMillis(): number } | null | undefined;
export type Doc = Record<string, unknown> & { folders?: string[]; addedAt?: Stamp; updatedAt?: Stamp };
export type FolderDoc = { id: string; name: string; emoji?: string; public?: boolean };
export type Side = { list: Map<string, Doc>; reviews: Map<string, Doc>; folders: FolderDoc[]; episodes?: Map<string, Doc> };
export type Plan = {
	newFolders: FolderDoc[];
	/** Titles to write into the owner's list; review / episodes null = remove the owner's. */
	writes: { key: string; doc: Doc; review: Doc | null; episodes: Doc | null }[];
};

const ms = (s: Stamp) => s?.toMillis() ?? 0;
/** When the title last changed: the latest of its list doc, review and episodes (no change time = when it was added). */
const time = (side: Side, key: string) => {
	const d = side.list.get(key)!;
	return Math.max(ms(d.updatedAt ?? d.addedAt), ms(side.reviews.get(key)?.updatedAt), ms(side.episodes?.get(key)?.updatedAt));
};

/** Newest change wins per title (its status, review and folders); folders join by name, up to `max` folders. */
export function plan(owner: Side, joiner: Side, newId: () => string, max: number): Plan {
	const byName = new Map(owner.folders.map((f) => [f.name.trim().toLowerCase(), f.id]));
	const idFor = new Map<string, string | null>();
	const newFolders: FolderDoc[] = [];
	for (const f of joiner.folders) {
		const name = f.name.trim().toLowerCase();
		let id = byName.get(name) ?? null;
		if (!id && owner.folders.length + newFolders.length < max) {
			id = newId();
			newFolders.push({ ...f, id });
			byName.set(name, id);
		}
		idFor.set(f.id, id); // null: over the limit, dropped (its titles stay in the list)
	}

	const writes: Plan['writes'] = [];
	for (const [key, d] of joiner.list) {
		if (owner.list.has(key) && time(owner, key) >= time(joiner, key)) continue;
		const folders = (d.folders ?? []).map((id) => idFor.get(id)).filter((id): id is string => !!id);
		writes.push({
			key,
			doc: { ...d, folders: [...new Set(folders)] },
			review: joiner.reviews.get(key) ?? null,
			episodes: joiner.episodes?.get(key) ?? null
		});
	}
	return { newFolders, writes };
}
