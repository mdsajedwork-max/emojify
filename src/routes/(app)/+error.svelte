<script lang="ts">
	import { page } from '$app/state';
	import { EmptyState } from '#lib/ds/index.js';
</script>

<svelte:head><title>{page.status === 404 ? 'Not found' : 'Oops'} · Emojify</title></svelte:head>

{#if page.status === 404}
	<EmptyState title="🙈" text="We couldn't find that title.">
		{#snippet action()}<a href="/home">Back to home</a>{/snippet}
	</EmptyState>
{:else}
	<EmptyState title="😵" text="Something went wrong loading this page. Try again in a moment.">
		{#snippet action()}<a href="/home">Back to home</a>{/snippet}
	</EmptyState>
{/if}
