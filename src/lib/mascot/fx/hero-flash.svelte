<!-- A green flash bursting from the watch, with a ring of light, for the alien transformation (Ben 10). -->
<script lang="ts">
	let { dur, dir }: { dur: number; dir: 1 | -1 } = $props();
</script>

<div class="fx" style:--d="{dur}s">
	<span class="screen"></span><span class="ring"></span><span class="core"></span>
</div>

<style>
	.fx { position: absolute; inset: 0; }
	.screen { position: absolute; inset: -100vmax; background: radial-gradient(circle at 50% 80%, #8dff6acc, #2fd14a55 40%, transparent 70%);
		pointer-events: none; animation: flash var(--d) ease-out both; }
	.ring { position: absolute; left: 50%; top: 55%; width: 60px; height: 60px; margin: -30px; border-radius: 50%;
		border: 4px solid #7dff5a; box-shadow: 0 0 16px #39e639, inset 0 0 12px #39e639; animation: ring var(--d) ease-out both; }
	.core { position: absolute; left: 50%; top: 55%; width: 40px; height: 40px; margin: -20px; border-radius: 50%;
		background: radial-gradient(#fff, #9dff7a 45%, transparent 70%); animation: ring var(--d) ease-out both; }
	@keyframes flash { from { opacity: 0; } 15% { opacity: 1; } to { opacity: 0; } }
	@keyframes ring { from { scale: 0.2; opacity: 1; } to { scale: 4; opacity: 0; } }
</style>
