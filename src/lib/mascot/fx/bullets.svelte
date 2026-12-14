<!-- Bullets passing in slow motion with rippling air trails (The Matrix). -->
<script lang="ts">
	let { dur, dir }: { dur: number; dir: 1 | -1 } = $props();
</script>

<div class="fx" style:--d="{dur}s" style:--s={dir}>
	{#each [-26, -6, 14] as y, i (i)}
		<span class="b" style:--y="{y}px" style:--t="{i * 0.12}"><i></i></span>
	{/each}
</div>

<style>
	.fx { position: absolute; left: 50%; top: 40%; scale: var(--s) 1; }
	.b { position: absolute; top: var(--y); left: 0; animation: pass var(--d) calc(var(--d) * var(--t)) linear both; }
	.b::before { content: ''; position: absolute; width: 12px; height: 5px; margin-top: -2.5px; border-radius: 0 4px 4px 0; background: #c9a24b; }
	.b i { position: absolute; right: 12px; top: -7px; width: 60px; height: 14px; border-radius: 50%;
		border: 1px solid #9fe8b8aa; border-left: 0; }
	@keyframes pass { from { translate: -60vw 0; } to { translate: 60vw 0; } }
</style>
