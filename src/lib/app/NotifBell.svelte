<!-- Top bar bell: notifications (notes.svelte.ts) and invites waiting for me (link.svelte.ts). Signed-in only. -->
<script lang="ts">
	import { Modal, EmptyState } from '#lib/ds/index.js';
	import { mine, sheet } from '#lib/me.svelte.js';
	import { link } from '#lib/link.svelte.js';
	import { notes, unread, markSeen, icon } from '#lib/notes.svelte.js';

	let { size = 40 }: { size?: number } = $props();
	let open = $state(false);

	const dot = $derived(unread() || mine.invite);
	const external = (href: string) => /^https?:\/\//.test(href);

	function show() {
		open = true;
		markSeen();
	}
	// invites are accepted in the account sheet (it warns about merging lists first)
	function review() {
		open = false;
		sheet.open = true;
	}
</script>

<button class="bell" style:--z="{size}px" onclick={show} aria-label={dot ? 'Notifications, new' : 'Notifications'}>
	<span class="emoji" aria-hidden="true">🔔</span>
	{#if dot}<span class="dot"></span>{/if}
</button>

<Modal bind:open title="Notifications">
	{#if !link.incoming.length && !notes.list.length}
		<EmptyState title="All caught up" text="News and invites show up here." />
	{:else}
		<ul class="list">
			{#each link.incoming as inv (inv.id)}
				<li>
					<img src="/fluent-emoji/mail.png" width="36" height="36" alt="" />
					<div class="txt">
						<p class="t">{inv.fromName} wants to share their list</p>
						<p class="b ds-dim">{inv.fromEmail}</p>
						<button class="act" onclick={review}>Review invite</button>
					</div>
				</li>
			{/each}
			{#each notes.list as n (n.id)}
				<li>
					<img src="/fluent-emoji/{icon(n.type)}.png" width="36" height="36" alt="" />
					<div class="txt">
						<p class="t">{n.title}</p>
						{#if n.body}<p class="b ds-dim">{n.body}</p>{/if}
						{#if n.action}
							<a class="act" href={n.action.href} onclick={() => (open = false)} {...external(n.action.href) ? { target: '_blank', rel: 'noopener noreferrer' } : {}}>{n.action.label}</a>
						{/if}
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</Modal>

<style>
	.bell {
		position: relative;
		display: grid;
		place-items: center;
		width: var(--z);
		height: var(--z);
		margin-right: var(--ds-s2);
		margin-left: auto;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		box-shadow: none;
		color: var(--sk-ink);
	}
	.bell:active {
		background: var(--ds-fill);
	}
	.emoji {
		font-size: calc(var(--z) * 0.62);
		line-height: 1;
	}
	.dot {
		position: absolute;
		top: 4px;
		right: 4px;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--ds-danger);
	}
	:global([data-theme='emojify']) .dot {
		background: #ffcf3f;
	}
	.list {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		gap: var(--ds-s3);
		padding: var(--ds-s3) 0;
	}
	li + li {
		border-top: 1px solid var(--sk-track);
	}
	:global([data-theme='emojify']) li + li {
		border-top: 0;
	}
	li img {
		flex: none;
	}
	.txt {
		min-width: 0;
		flex: 1;
	}
	.t {
		margin: 0;
		font-weight: 600;
	}
	.b {
		margin: 2px 0 0;
		overflow-wrap: anywhere;
	}
	.act {
		display: inline-flex;
		align-items: center;
		min-height: 36px;
		margin-top: var(--ds-s2);
		padding: 0 var(--ds-s4);
		border-radius: 12px;
		background: var(--sk-pri);
		color: var(--sk-on-pri);
		font-weight: 600;
		text-decoration: none;
	}
	:global([data-theme='emojify']) .act {
		border: 0;
		box-shadow: none;
		color: #1a1a1a;
		font-weight: 500;
	}
</style>
