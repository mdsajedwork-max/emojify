<script lang="ts">
	import CategoryPage from '#lib/app/CategoryPage.svelte';
	let { data } = $props();
</script>

<CategoryPage {data} />
