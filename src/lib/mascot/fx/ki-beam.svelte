<!-- A huge energy beam fired across the screen (Kamehameha). -->
<script lang="ts">
	let { dur, dir }: { dur: number; dir: 1 | -1 } = $props();
</script>

<div class="fx" style:--d="{dur}s" style:--s={dir}>
	<span class="beam"></span><span class="head"></span>
</div>

<style>
	.fx { position: absolute; left: 50%; top: 55%; scale: var(--s) 1; }
	.beam { position: absolute; left: 20px; top: -22px; height: 44px; width: 110vw; border-radius: 22px;
		transform-origin: left center;
		background: linear-gradient(#3cb4ff00, #3cb4ff 18%, #bff0ff 35%, #fff 50%, #bff0ff 65%, #3cb4ff 82%, #3cb4ff00);
		filter: drop-shadow(0 0 16px #3cb4ff); animation: shoot var(--d) ease-out both, thrum 0.06s steps(2) infinite; }
	.head { position: absolute; left: 4px; top: -36px; width: 72px; height: 72px; border-radius: 50%;
		background: radial-gradient(circle, #fff 0 35%, #8fe3ff 55%, transparent 70%); filter: drop-shadow(0 0 18px #3cb4ff);
		animation: fade var(--d) ease-out both, thrum 0.06s steps(2) infinite; }
	@keyframes shoot { from { scale: 0 0.4; } 15% { scale: 1 1.1; } 80% { scale: 1 1; opacity: 1; } to { scale: 1 0.1; opacity: 0; } }
	@keyframes fade { 80% { opacity: 1; } to { opacity: 0; scale: 0.3; } }
	@keyframes thrum { 50% { translate: 0 1.5px; } }
</style>
