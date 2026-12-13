<!-- Emojify nav icon: a Microsoft Fluent 3D emoji (static/fluent-emoji, MIT). `play` (a tap) gives it a small hop. -->
<script module lang="ts">
	export type IconName = 'home' | 'movies' | 'tv' | 'anime' | 'list' | 'ai' | 'globe';
</script>

<script lang="ts">
	let { name, play = false, size = 28 }: { name: IconName; play?: boolean; size?: number } = $props();
</script>

<img class="emo" class:play src="/fluent-emoji/{name}.png" width={size} height={size} alt="" aria-hidden="true" draggable="false" />

<style>
	.emo {
		display: block;
		object-fit: contain;
	}
	.play {
		animation: hop 0.36s ease;
	}
	@keyframes hop {
		40% {
			transform: translateY(-4px) scale(1.1);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.play {
			animation: none;
		}
	}
	:global(html[data-fx='off']) .play {
		animation: none;
	}
</style>
