<!-- One person in a list: avatar, name, saved count (opens their profile), then a follow button. -->
<script lang="ts">
	import { Avatar } from '#lib/ds/index.js';
	import FollowButton from '#lib/app/FollowButton.svelte';
	import type { Profile } from '#lib/social.svelte.js';
	import PaperIcon from '#lib/app/PaperIcon.svelte';

	let { p }: { p: Profile } = $props();
</script>

<li class="row">
	<a class="who" href="/u/{p.uid}">
		<Avatar src={p.photo} name={p.name} size={48} />
		<span class="text">
			<span class="name">{p.name}</span>
			<span class="ds-small ds-dim"><PaperIcon name="list" size={14} /> {p.count} saved</span>
		</span>
	</a>
	<FollowButton uid={p.uid} name={p.name} />
</li>

<style>
	.row {
		display: flex;
		align-items: center;
		gap: var(--ds-s3);
		padding: var(--ds-s3);
		background: var(--sk-card);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
		box-shadow: var(--ds-sh-hard, 4px 5px 0 var(--sk-soft));
	}
	.who {
		flex: 1;
		display: flex;
		align-items: center;
		gap: var(--ds-s3);
		min-width: 0;
		color: var(--sk-ink);
		text-decoration: none;
	}
	.text {
		display: grid;
		min-width: 0;
	}
	.name {
		font-weight: var(--ds-w-heavy);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* Emojify: flat filled row */
	:global([data-theme='emojify']) .row {
		padding: var(--ds-s2) var(--ds-s3);
		background: var(--ds-fill);
		border: 0;
		border-radius: 16px;
		box-shadow: none;
	}
	:global([data-theme='emojify']) .name {
		font-weight: 500;
		font-size: 15px;
		line-height: 20px;
	}

	:global([data-theme='emojify']) .row :global(.ds-small) {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-size: 12px;
		line-height: 16px;
	}

	/* Emojify: edge-to-edge row: square avatar fills the left, the button fills the right */
	:global([data-theme='emojify']) .row {
		padding: 0;
		gap: 0;
		align-items: stretch;
		min-height: 64px;
		overflow: hidden;
	}
	:global([data-theme='emojify']) .who {
		padding-right: var(--ds-s3);
	}
	:global([data-theme='emojify']) .who :global(.av) {
		width: 64px;
		height: auto;
		align-self: stretch;
		border: 0;
		border-radius: 0;
		box-shadow: none;
	}
	:global([data-theme='emojify']) .row :global(.follow) {
		min-height: 0;
		padding: 0 var(--ds-s3);
		border-radius: 0;
	}
</style>
