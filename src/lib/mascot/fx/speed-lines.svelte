<!-- Manga speed lines bursting out for a sudden stretch punch (Gomu Gomu no Pistol). -->
<script lang="ts">
	let { dur, dir }: { dur: number; dir: 1 | -1 } = $props();
</script>

<div class="fx" style:--d="{dur}s" style:--s={dir}>
	{#each { length: 9 } as _, i (i)}<span class="l" style:--y="{(i - 4) * 9}px" style:--w="{50 + (i % 3) * 30}px"></span>{/each}
	<span class="fist"></span>
</div>

<style>
	.fx { position: absolute; left: 50%; top: 55%; scale: var(--s) 1; }
	.l { position: absolute; left: 30px; top: var(--y); width: var(--w); height: 2px; background: currentColor; color: var(--sk-ink, #222);
		border-radius: 2px; animation: zip var(--d) ease-out both; }
	.fist { position: absolute; left: 0; top: -14px; width: 28px; height: 28px; border-radius: 40%; background: #f5c89a;
		border: 2px solid #3a2a1a; animation: punch var(--d) cubic-bezier(0.2, 1.4, 0.4, 1) both; }
	@keyframes zip { from { translate: -20px 0; opacity: 0; } 30% { opacity: 1; } to { translate: 90px 0; opacity: 0; } }
	@keyframes punch { from { translate: 0 0; scale: 0.6; } 40% { translate: 120px 0; scale: 1.2; } 70% { translate: 120px 0; } to { translate: 0 0; scale: 0.6; opacity: 0; } }
</style>
