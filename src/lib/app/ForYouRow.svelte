<!-- "As you liked X": titles similar to my most recently changed watched title rated above 5 (of 10).
     `ai` (Home): the AI's picks for my newest review above 5, while "AI for As you liked" is on and they're saved.
     `match` limits both the liked title and the suggestions (e.g. anime only); falls back to the given row. -->
<script lang="ts">
	import PosterRow from '#lib/app/PosterRow.svelte';
	import StreamedRow from '#lib/app/StreamedRow.svelte';
	import { list } from '#lib/list.svelte.js';
	import { homeAi, newestLiked } from '#lib/homeai.svelte.js';
	import type { Section, Title } from '#lib/server/tmdb.js';

	let {
		match = () => true,
		fallback,
		seedName,
		ai = false
	}: { match?: (t: Title) => boolean; fallback: Promise<Section>; seedName: string | null; ai?: boolean } = $props();

	const ms = (t: unknown) => (t as { toMillis?: () => number } | undefined)?.toMillis?.() ?? Date.now();
	const changed = (s: object) => ms((s as { updatedAt?: unknown; addedAt?: unknown }).updatedAt ?? (s as { addedAt?: unknown }).addedAt);
	const liked = $derived(
		ai ? newestLiked() ?? undefined : list.items.filter((s) => s.status === 'watched' && (s.review?.rating ?? 0) > 5 && match(s)).sort((a, b) => changed(b) - changed(a))[0]
	);
	const likedKey = $derived(liked ? `${liked.type}-${liked.id}` : '');
	let similar = $state<{ key: string; items: Title[]; failed: boolean } | null>(null);
	$effect(() => {
		const k = likedKey;
		if (!liked || similar?.key === k) return;
		fetch(`/api/similar?type=${liked.type}&id=${liked.id}`)
			.then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
			.then((items: Title[]) => (similar = { key: k, items: items.filter(match), failed: false }))
			.catch(() => (similar = { key: k, items: [], failed: true }));
	});
	const fromAi = $derived(
		ai && homeAi.likedAi && homeAi.liked && homeAi.liked.from.key === likedKey && homeAi.liked.items.length ? homeAi.liked : null
	);
	// until a liked title's matches arrive (or with none), show the fallback row
	const mine = $derived(liked && similar?.key === likedKey && (similar.failed || similar.items.length) ? similar : null);
</script>

{#if fromAi}
	<PosterRow title="As you liked {fromAi.from.name}" subtitle="Picked for you" items={fromAi.items} ai />
{:else if mine}
	<PosterRow title="As you liked {liked?.name ?? ''}" subtitle="Similar titles" items={mine.items} failed={mine.failed} />
{:else}
	<StreamedRow title="You might also like" subtitle={seedName ? `Because ${seedName} is trending` : ''} section={fallback} />
{/if}
