<!-- Menacing 'ゴ' symbols rising in the air around a dramatic pose (JoJo). -->
<script lang="ts">
	let { dur, dir }: { dur: number; dir: 1 | -1 } = $props();
</script>

<div class="fx" style:--d="{dur}s">
	{#each [[-58, 0], [52, 0.15], [-44, 0.35], [60, 0.5], [-62, 0.7]] as [x, t], i (i)}
		<span class="g" style:--x="{x}px" style:--t="{t}" style:--r="{i % 2 ? 12 : -12}deg">ゴ</span>
	{/each}
</div>

<style>
	.fx { position: absolute; inset: 0; }
	.g { position: absolute; left: 50%; bottom: 20%; translate: var(--x) 0; rotate: var(--r); font: 900 22px/1 system-ui, sans-serif;
		color: #b14cff; -webkit-text-stroke: 1px #2a0a40; animation: float calc(var(--d) * 0.6) calc(var(--d) * var(--t)) ease-out both; }
	@keyframes float { from { transform: translateY(10px) scale(0.5); opacity: 0; } 20% { opacity: 1; transform: translateY(0) scale(1); }
		80% { opacity: 1; } to { transform: translateY(-50px) scale(1.1); opacity: 0; } }
</style>
