<!-- A static placeholder block. No shimmer: nothing moves at rest. -->
<script lang="ts">
	let { width = '100%', height = '1em' }: { width?: string; height?: string } = $props();
</script>

<span class="sk" style:width style:height aria-hidden="true"></span>

<style>
	.sk {
		display: block;
		background: var(--sk-track);
		border-radius: var(--ds-r-sm);
	}
</style>
