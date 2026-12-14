<!-- A web line shot up to the top of the screen to swing from (Spider-Man). -->
<script lang="ts">
	let { dur, dir }: { dur: number; dir: 1 | -1 } = $props();
</script>

<div class="fx" style:--d="{dur}s" style:--s={dir}>
	<span class="line"></span>
</div>

<style>
	.fx { position: absolute; left: 50%; top: 20%; scale: var(--s) 1; }
	.line { position: absolute; left: 0; bottom: 0; width: 2px; height: 120vh; background: linear-gradient(#fff0, #fff 30%, #eee);
		transform-origin: bottom center; rotate: 28deg; box-shadow: 0 0 3px #fff;
		animation: shoot var(--d) ease-out both; }
	@keyframes shoot { from { scale: 1 0; } 12% { scale: 1 1; } 85% { opacity: 1; } to { opacity: 0; } }
</style>
