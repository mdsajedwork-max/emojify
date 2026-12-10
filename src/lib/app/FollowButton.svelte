<!-- Follow / Following / Friends toggle for one person. -->
<script lang="ts">
	import { toast } from '#lib/ds/index.js';
	import { social, follow, unfollow } from '#lib/social.svelte.js';
	import { session } from '#lib/firebase.svelte.js';

	let { uid, name }: { uid: string; name: string } = $props();
	let busy = $state(false);

	const iFollow = $derived(social.following.includes(uid));
	const theyFollow = $derived(social.followers.includes(uid));
	const label = $derived(iFollow ? (theyFollow ? '🤝 Friends' : '✅ Following') : theyFollow ? '👋 Follow back' : '➕ Follow');

	async function toggle(el: HTMLElement) {
		busy = true;
		try {
			if (iFollow) {
				await unfollow(uid);
				toast(`Unfollowed ${name}`);
			} else {
				await follow(uid);
				toast(theyFollow ? `You and ${name} are now friends 🤝` : `Following ${name}`);
			}
		} catch (e) {
			console.error(e);
			toast("Couldn't update. Try again.", { tone: 'danger' });
		} finally {
			busy = false;
		}
	}
</script>

{#if session.user?.uid !== uid}
	<button
		class="follow"
		class:on={iFollow}
		aria-pressed={iFollow}
		disabled={busy || !social.ready}
		onclick={(e) => toggle(e.currentTarget)}>{label}</button
	>
{/if}

<style>
	.follow {
		flex: none;
		padding: 6px 14px;
		background: var(--sk-pri);
		color: var(--sk-on-pri);
		font: var(--ds-t-small);
		font-weight: var(--ds-w-heavy);
		border-radius: var(--ds-r-pill);
		white-space: nowrap;
		touch-action: manipulation;
	}
	.on {
		background: var(--sk-card);
		color: var(--sk-ink);
		box-shadow: var(--ds-sh-hard, 3px 3px 0 var(--sk-acc));
	}
	.follow:disabled {
		opacity: 0.7;
	}

	/* Emojify: flat 32px pill; following = quiet fill */
	:global([data-theme='emojify']) .follow {
		min-height: 32px;
		padding: 0 14px;
		border: 0;
		box-shadow: none;
		color: #1a1a1a;
		font-weight: 500;
		font-size: 13px;
	}
	:global([data-theme='emojify']) .on {
		background: color-mix(in srgb, var(--sk-ink) 10%, transparent);
		color: var(--sk-ink);
		box-shadow: none;
	}
</style>
