<!-- Lightning bolts striking down onto the bot from the sky (Thor's hammer). -->
<script lang="ts">
	let { dur, dir }: { dur: number; dir: 1 | -1 } = $props();
</script>

<div class="fx" style:--d="{dur}s">
	{#each [-14, 10] as x, i (i)}
		<svg class="bolt" style:--x="{x}px" style:--t="{i * 0.12}" viewBox="0 0 40 400" preserveAspectRatio="none">
			<path d="M22 0 L10 120 L26 130 L8 260 L24 268 L14 400" />
		</svg>
	{/each}
	<span class="flash"></span>
</div>

<style>
	.fx { position: absolute; inset: 0; }
	.bolt { position: absolute; left: 50%; bottom: 70%; width: 30px; height: 100vh; margin-left: -15px; translate: var(--x) 0;
		fill: none; stroke: #e8f6ff; stroke-width: 3; filter: drop-shadow(0 0 6px #7cc8ff) drop-shadow(0 0 14px #3f8cff);
		animation: strike calc(var(--d) * 0.6) calc(var(--d) * var(--t)) steps(1) both; }
	.flash { position: absolute; left: 50%; top: 15%; width: 90px; height: 90px; margin: -45px; border-radius: 50%;
		background: radial-gradient(#fff, #9fd6ff 40%, transparent 70%); animation: pop var(--d) ease-out both; }
	@keyframes strike { 0% { opacity: 1; } 20% { opacity: 0.2; } 35% { opacity: 1; } 60% { opacity: 0; } 70% { opacity: 1; } 100% { opacity: 0; } }
	@keyframes pop { from { scale: 0.2; opacity: 1; } to { scale: 1.6; opacity: 0; } }
</style>
