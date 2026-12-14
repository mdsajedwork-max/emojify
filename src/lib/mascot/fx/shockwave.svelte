<!-- A ground slam: a ring bursts outward along the floor with flying dust (Hulk smash, hammer slam). -->
<script lang="ts">
	let { dur, dir }: { dur: number; dir: 1 | -1 } = $props();
</script>

<div class="fx" style:--d="{dur}s">
	<span class="ring"></span>
	{#each [-1, 1] as s (s)}{#each [0, 1, 2] as i (i)}<span class="dust" style:--s={s} style:--i={i}></span>{/each}{/each}
</div>

<style>
	.fx { position: absolute; left: 50%; bottom: 4%; }
	.ring { position: absolute; width: 60px; height: 14px; margin: -7px -30px; border-radius: 50%; border: 3px solid #fff8;
		box-shadow: 0 0 10px #fff6; animation: burst var(--d) ease-out both; }
	.dust { position: absolute; width: 10px; height: 10px; margin: -5px; border-radius: 50%; background: #c9b79c;
		animation: fly var(--d) calc(var(--i) * 0.04s) ease-out both; }
	@keyframes burst { from { scale: 0.3; opacity: 1; } to { scale: 3.4 2.4; opacity: 0; } }
	@keyframes fly { from { translate: 0 0; opacity: 1; }
		to { translate: calc(var(--s) * (40px + var(--i) * 18px)) calc(-30px + var(--i) * 10px); opacity: 0; scale: 0.4; } }
</style>
