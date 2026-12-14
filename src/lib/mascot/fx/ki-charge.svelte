<!-- Energy gathering into a glowing ball in front of the bot (Kamehameha charge). -->
<script lang="ts">
	let { dur, dir }: { dur: number; dir: 1 | -1 } = $props();
</script>

<div class="fx" style:--d="{dur}s" style:--x="{dir * 34}px">
	<span class="ball"></span>
	{#each { length: 8 } as _, i (i)}<span class="p" style:--a="{i * 45}deg"></span>{/each}
</div>

<style>
	.fx { position: absolute; left: 50%; top: 55%; translate: var(--x) 0; }
	.ball { position: absolute; width: 34px; height: 34px; margin: -17px; border-radius: 50%;
		background: radial-gradient(circle, #fff 0 25%, #8fe3ff 45%, rgb(40 140 255 / 0.6) 65%, transparent 72%);
		filter: drop-shadow(0 0 12px #3cb4ff); animation: grow var(--d) ease-in both, flick 0.08s steps(2) infinite; }
	.p { position: absolute; width: 5px; height: 5px; margin: -2.5px; border-radius: 50%; background: #bff0ff;
		box-shadow: 0 0 6px #3cb4ff; rotate: var(--a); animation: suck calc(var(--d) / 3) linear infinite; }
	@keyframes grow { from { scale: 0.1; } to { scale: 1.2; } }
	@keyframes flick { 50% { opacity: 0.85; } }
	@keyframes suck { from { transform: translateX(46px); opacity: 0; } 30% { opacity: 1; } to { transform: translateX(4px); opacity: 0; } }
</style>
