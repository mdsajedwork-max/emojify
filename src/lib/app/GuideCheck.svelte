<!-- "Check for new titles" for one guide. Also checks once per visit, quietly, when a key is saved and the guide's
     last check is a month old or missing. The server enforces both cooldowns; this only shows them. -->
<script lang="ts">
	import { refresh, FranchiseError } from '#lib/franchise.js';
	import { hasAi } from '#lib/aikey.svelte.js';
	import { session } from '#lib/firebase.svelte.js';
	import { MANUAL_MS, AUTO_MS } from '#lib/franchise-limits.js';
	import { toast } from '#lib/ds/index.js';
	import AiKeyHint from '#lib/app/AiKeyHint.svelte';

	let { id, checkedAt }: { id: string; checkedAt: number | null } = $props();

	let busy = $state(false);
	let msg = $state('');
	let now = $state(Date.now());
	$effect(() => {
		const t = setInterval(() => (now = Date.now()), 60_000);
		return () => clearInterval(t);
	});

	const again = $derived(checkedAt ? checkedAt + MANUAL_MS : 0);
	const waiting = $derived(now < again);
	const when = $derived(new Date(again).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' }));

	async function check() {
		busy = true;
		msg = '';
		try {
			const { added } = await refresh(id, true);
			msg = added ? `${added} new title${added === 1 ? '' : 's'} added` : 'No new titles yet';
		} catch (e) {
			console.error(e);
			msg = e instanceof FranchiseError ? e.message : "Couldn't check. Try again.";
		} finally {
			busy = false;
		}
	}

	// once per visit: a failure or a refusal (checked recently, or another check running) is fine to ignore
	let autoAsked = false;
	$effect(() => {
		if (autoAsked || !hasAi() || !session.user) return;
		if (checkedAt && Date.now() - checkedAt < AUTO_MS) return;
		autoAsked = true;
		refresh(id, false).catch((e) => console.info('auto check skipped', e instanceof FranchiseError ? e.message : e));
	});
</script>

<div class="check">
	{#if !hasAi()}
		<AiKeyHint text="Add your Gemini key to check this guide for new titles." />
	{:else}
		<button class="go" disabled={busy || waiting} onclick={check}>
			{busy ? 'Checking…' : waiting ? `Check again ${when}` : 'Check for new titles'}
		</button>
		{#if msg}<p class="ds-small msg" role="status">{msg}</p>{/if}
	{/if}
</div>

<style>
	.check {
		margin-top: var(--ds-s3);
	}
	.go {
		padding: 0 var(--ds-s5);
		min-height: 44px;
		background: var(--sk-pri);
		color: var(--sk-on-pri);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
		box-shadow: var(--ds-sh-hard, 4px 5px 0 var(--sk-soft));
	}
	.go:disabled {
		opacity: 0.6;
	}
	.msg {
		margin: var(--ds-s2) 0 0;
		font-weight: var(--ds-w-bold);
	}

	:global([data-theme='emojify']) .go {
		border: 0;
		border-radius: 12px;
		box-shadow: none;
		color: #1a1a1a;
		font-weight: 500;
		font-size: 14px;
	}
	:global([data-theme='emojify']) .msg {
		font-weight: 400;
		color: var(--sk-dim);
	}
</style>
