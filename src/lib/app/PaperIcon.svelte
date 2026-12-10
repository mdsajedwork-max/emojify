<!-- Emojify icon: the same names as the Anime PaperIcon, drawn as Microsoft Fluent 3D emoji (static/fluent-emoji, MIT). -->
<script module lang="ts">
	import type { IconName } from '#lib/app/NavIcon.svelte';
	export type PaperName =
		| IconName
		| 'search' | 'filter' | 'calendar' | 'edit' | 'lock' | 'globe' | 'trash' | 'check' | 'genres'
		| 'burst' | 'compass' | 'palette' | 'comedy' | 'fedora' | 'camera' | 'masks' | 'family' | 'balloon' | 'wand'
		| 'scroll' | 'ghost' | 'note' | 'keyhole' | 'heart' | 'rocket' | 'bolt' | 'shield' | 'cactus' | 'news' | 'mic'
		| 'bubbles' | 'ticket' | 'pin' | 'image' | 'link' | 'mail' | 'send' | 'gear' | 'star' | 'clock' | 'play' | 'folder';

	/** the 4 list statuses */
	export const STATUS_ICON = { planning: 'pin', ongoing: 'tv', watched: 'check', dropped: 'trash' } as const satisfies Record<string, PaperName>;

	// TMDB genre names (movies and TV) -> icon; first match wins
	const GENRES: [RegExp, PaperName][] = [
		[/sci-?fi|science/i, 'rocket'],
		[/action/i, 'burst'],
		[/adventure/i, 'compass'],
		[/animation/i, 'palette'],
		[/comedy/i, 'comedy'],
		[/crime/i, 'fedora'],
		[/documentary|reality/i, 'camera'],
		[/drama/i, 'masks'],
		[/family/i, 'family'],
		[/kids/i, 'balloon'],
		[/fantasy/i, 'wand'],
		[/history/i, 'scroll'],
		[/horror/i, 'ghost'],
		[/music/i, 'note'],
		[/mystery/i, 'keyhole'],
		[/romance/i, 'heart'],
		[/thriller/i, 'bolt'],
		[/war|politic/i, 'shield'],
		[/western/i, 'cactus'],
		[/news/i, 'news'],
		[/talk/i, 'mic'],
		[/soap/i, 'bubbles'],
		[/tv movie/i, 'tv']
	];
	export const genreIcon = (name: string): PaperName => GENRES.find(([re]) => re.test(name))?.[1] ?? 'ticket';
</script>

<script lang="ts">
	let { name, size = 20 }: { name: PaperName; size?: number } = $props();
</script>

<img class="emo" src="/fluent-emoji/{name}.png" width={size} height={size} alt="" aria-hidden="true" draggable="false" />

<style>
	.emo {
		display: inline-block;
		flex: none;
		vertical-align: middle;
		object-fit: contain;
	}
</style>
