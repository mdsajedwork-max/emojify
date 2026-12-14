<!-- A spinning swirl of blue energy held in front of the bot (Rasengan). -->
<script lang="ts">
	let { dur, dir }: { dur: number; dir: 1 | -1 } = $props();
</script>

<div class="fx" style:--d="{dur}s" style:--x="{dir * 38}px">
	<span class="core"></span><span class="ring r1"></span><span class="ring r2"></span>
</div>

<style>
	.fx { position: absolute; left: 50%; top: 58%; translate: var(--x) 0; animation: life var(--d) ease-out both; }
	.core { position: absolute; width: 40px; height: 40px; margin: -20px; border-radius: 50%;
		background: conic-gradient(#fff, #6fd0ff, #1e7bff, #bdf, #fff, #4fb8ff, #1e7bff, #fff);
		mask: radial-gradient(circle, #000 60%, transparent 71%); filter: drop-shadow(0 0 10px #4fb8ff);
		animation: spin 0.25s linear infinite; }
	.ring { position: absolute; width: 54px; height: 54px; margin: -27px; border-radius: 50%;
		border: 2px solid #bff0ff; border-color: #bff0ff transparent #6fd0ff transparent; animation: spin 0.35s linear infinite; }
	.r2 { width: 64px; height: 30px; margin: -15px -32px; animation-duration: 0.5s; animation-direction: reverse; opacity: 0.7; }
	@keyframes spin { to { rotate: 360deg; } }
	@keyframes life { from { scale: 0; } 15% { scale: 1; } 70% { scale: 1.1; translate: var(--x) 0; }
		85% { scale: 1.5; translate: calc(var(--x) * 2) 0; opacity: 1; } to { scale: 2; translate: calc(var(--x) * 2.6) 0; opacity: 0; } }
</style>
