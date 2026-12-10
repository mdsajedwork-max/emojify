<!-- The on-device voice model's one-time download: a toast with a loading bar. `pct` 0..100, -1 hides it. -->
<script lang="ts">
	let { pct }: { pct: number } = $props();
</script>

{#if pct >= 0}
	<div class="dl-toast" role="status">
		<p>⬇️ Downloading voice model <span>{pct}%</span></p>
		<div class="dl-bar"><i style:width="{pct}%"></i></div>
		<p class="dl-note">About 40 MB, only once. Then voice works offline.</p>
	</div>
{/if}

<style>
	.dl-toast {
		position: fixed;
		left: 50%;
		bottom: calc(72px + env(safe-area-inset-bottom));
		z-index: 60;
		display: grid;
		gap: 8px;
		width: min(340px, calc(100vw - 32px));
		padding: 12px 16px;
		border-radius: 16px;
		background: var(--sk-ink, #1a1a1a);
		color: var(--ds-bg, #fff);
		translate: -50% 0;
		font-size: 14px;
	}
	.dl-toast p {
		display: flex;
		justify-content: space-between;
		margin: 0;
		font-weight: 500;
	}
	.dl-toast .dl-note {
		font-weight: 400;
		font-size: 12px;
		opacity: 0.7;
	}
	.dl-bar {
		height: 6px;
		overflow: hidden;
		border-radius: 3px;
		background: rgb(127 127 127 / 0.35);
	}
	.dl-bar i {
		display: block;
		height: 100%;
		border-radius: 3px;
		background: var(--sk-pri, #ffcf3f);
		transition: width 0.2s linear;
	}
</style>
