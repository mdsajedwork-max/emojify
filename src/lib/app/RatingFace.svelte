<!-- Emojify review faces (1 worst .. 10 best) as Microsoft Fluent 3D emoji. `loop`: a gentle bob (the review sheet). -->
<script lang="ts">
	let { rating, size = 22, loop = false }: { rating: number; size?: number; loop?: boolean } = $props();
	const r = $derived(Math.min(10, Math.max(1, Math.round(rating))));
	const LABEL = ['Hated it', 'Awful', 'Boring', 'Meh', 'Okay', 'Fine', 'Good', 'Great', 'Amazing', 'Mind-blowing'];
</script>

<img class="rf" class:loop src="/fluent-emoji/r{r}.png" width={size} height={size} alt="{LABEL[r - 1]} ({r} of 10)" draggable="false" style:--d="{(r % 5) * -0.37}s" />

<style>
	.rf {
		display: inline-block;
		flex: none;
		vertical-align: middle;
		object-fit: contain;
	}
	.loop {
		animation: bob 1.8s ease-in-out var(--d) infinite;
	}
	@keyframes bob {
		50% {
			transform: translateY(-2px) rotate(-4deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.loop {
			animation: none;
		}
	}
	:global(html[data-fx='off']) .loop {
		animation: none;
	}
</style>
