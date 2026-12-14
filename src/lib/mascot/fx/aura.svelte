<!-- A golden flame aura blazing around the bot with rising sparks (Super Saiyan). -->
<script lang="ts">
	let { dur, dir }: { dur: number; dir: 1 | -1 } = $props();
</script>

<div class="fx" style:--d="{dur}s">
	<span class="flame"></span>
	{#each { length: 7 } as _, i (i)}<span class="spark" style:--x="{(i - 3) * 13}px" style:--t="{(i % 3) * 0.12}s"></span>{/each}
</div>

<style>
	.fx { position: absolute; inset: 0; z-index: -1; animation: life var(--d) ease-out both; }
	.flame { position: absolute; left: 50%; bottom: 0; width: 130px; height: 150px; margin-left: -65px;
		border-radius: 50% 50% 45% 45% / 70% 70% 30% 30%;
		background: radial-gradient(ellipse at 50% 75%, #fff8 0 20%, #ffe066 35%, #ffb300aa 55%, transparent 70%);
		filter: blur(2px) drop-shadow(0 0 14px #ffc400); animation: lick 0.12s steps(2) infinite alternate; }
	.spark { position: absolute; left: 50%; bottom: 10%; width: 4px; height: 12px; border-radius: 2px; background: #fff3a0;
		box-shadow: 0 0 6px #ffd000; translate: var(--x) 0; animation: rise 0.5s var(--t) linear infinite; }
	@keyframes lick { to { scale: 1.06 0.96; } }
	@keyframes rise { from { transform: translateY(0); opacity: 1; } to { transform: translateY(-110px); opacity: 0; } }
	@keyframes life { from { opacity: 0; scale: 0.5; } 15% { opacity: 1; scale: 1.1; } 25% { scale: 1; } 85% { opacity: 1; } to { opacity: 0; } }
</style>
