<!-- "Your account": photo link, privacy (reviews, discoverability), linked account, AI key and preferences (this device), sign out. -->
<script lang="ts">
	import KeyGuide from '#lib/app/KeyGuide.svelte';
	import ImportSheet from '#lib/app/ImportSheet.svelte';
	import { session, logOut } from '#lib/firebase.svelte.js';
	import { Avatar, Modal, Toggle, toast, prefs } from '#lib/ds/index.js';
	import { isVideo } from '#lib/ds/Avatar.svelte';
	import { mine, saveSettings, setPhoto, PHOTO_MAX } from '#lib/social.svelte.js';
	import { link as share, linkedWith, checkInvite, sendInvite, dropInvite, preview, acceptInvite, type Invite } from '#lib/link.svelte.js';
	import { sheet } from '#lib/me.svelte.js';
	import { aiKey, setAiKey, clearAiKey, spareKey, setSpareKey, clearSpareKey, hasAi } from '#lib/aikey.svelte.js';
	import { testKey, testSpare, providerOf, AiError } from '#lib/gemini.js';
	import { homeAi, startHomeAi, setLikedAi } from '#lib/homeai.svelte.js';
	import PaperIcon from '#lib/app/PaperIcon.svelte';
	import { list } from '#lib/list.svelte.js';
	import { download, toCsv, toJson, toRows, toXlsx } from '#lib/export.js';

	let exporting = $state(false);
	let importing = $state(false);
	async function saveList(f: 'csv' | 'xlsx' | 'json') {
		exporting = true;
		try {
			const { items, folders } = await (await import('#lib/watchlist.svelte.js')).exportList();
			const name = `emojify-my-list-${new Date().toISOString().slice(0, 10)}.${f}`;
			const rows = toRows(items, folders);
			if (f === 'csv') download(name, toCsv(rows), 'text/csv;charset=utf-8');
			else if (f === 'xlsx') download(name, toXlsx(rows), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
			else download(name, toJson(items, folders), 'application/json');
		} catch (e) {
			console.error(e);
			toast("Couldn't download your list. Check your connection and try again.");
		} finally {
			exporting = false;
		}
	}

	let { open = $bindable(false) }: { open?: boolean } = $props();

	const p = $derived(mine.profile);
	const photo = $derived(p?.photo ?? session.user?.photoURL ?? null);
	const name = $derived(session.user?.displayName ?? '');

	// ---- photo link
	let link = $state('');
	let linkError = $state('');
	let checking = $state(false);
	let form = $state<HTMLElement>();
	$effect(() => {
		if (open) link = p?.photoCustom ? (p.photo ?? '') : ''; // start from the saved link each time
	});

	/** Does the link actually load as an image/GIF or a video? */
	function loads(url: string): Promise<boolean> {
		return new Promise((resolve) => {
			const video = isVideo(url);
			const el = video ? Object.assign(document.createElement('video'), { muted: true, preload: 'metadata' }) : new Image();
			const done = (ok: boolean) => {
				clearTimeout(timer);
				el.removeAttribute('src');
				resolve(ok);
			};
			const timer = setTimeout(() => done(false), 10_000);
			el.addEventListener(video ? 'loadedmetadata' : 'load', () => done(true), { once: true });
			el.addEventListener('error', () => done(false), { once: true });
			if (el instanceof HTMLImageElement) el.referrerPolicy = 'no-referrer';
			el.src = url;
		});
	}

	async function savePhoto(e: SubmitEvent) {
		e.preventDefault();
		linkError = '';
		checking = true;
		try {
			if (!(await loads(link.trim()))) throw new Error("That link didn't load as an image, GIF or video. Use a direct link to the file.");
			await setPhoto(link);
			toast('Photo updated');
		} catch (err) {
			linkError = err instanceof Error && !(err as { code?: string }).code ? err.message : "Couldn't save your photo. Try again.";
		} finally {
			checking = false;
		}
	}

	async function resetPhoto() {
		try {
			await setPhoto(null);
			link = '';
			linkError = '';
			toast('Back to your Google photo');
		} catch (err) {
			console.error(err);
			toast("Couldn't update your photo. Try again.", { tone: 'danger' });
		}
	}

	// ---- privacy: local copies of the saved values, put back if a save fails
	let reviewsPublic = $state(true);
	let discoverable = $state(true);
	$effect(() => {
		if (!p) return;
		reviewsPublic = p.reviewsPublic;
		discoverable = p.discoverable;
	});
	async function save(next: { reviewsPublic?: boolean; discoverable?: boolean }, done: string) {
		try {
			await saveSettings(next);
			toast(done);
		} catch (err) {
			console.error(err);
			toast("Couldn't save that. Try again.", { tone: 'danger' });
			reviewsPublic = p?.reviewsPublic ?? true;
			discoverable = p?.discoverable ?? true;
		}
	}

	// ---- linked account (two warnings: before inviting, before accepting)
	const other = $derived(linkedWith());
	let inviteTo = $state('');
	let inviteError = $state('');
	let inviteForm = $state<HTMLElement>();
	let warnInvite = $state(false);
	let warnAccept = $state(false);
	let accepting = $state<Invite | null>(null); // the invite the merge warning is about
	let counts = $state<{ mine: number; theirs: number; both: number } | null>(null);
	let busy = $state(false);
	const readable = (err: unknown, fallback: string) =>
		err instanceof Error && !(err as { code?: string }).code ? err.message : (console.error(err), fallback);

	function askInvite(e: SubmitEvent) {
		e.preventDefault();
		inviteError = '';
		try {
			checkInvite(inviteTo);
			warnInvite = true;
		} catch (err) {
			inviteError = readable(err, "Couldn't check that email.");
		}
	}
	async function invite() {
		busy = true;
		try {
			await sendInvite(inviteTo);
			inviteTo = '';
			toast('Invite sent');
		} catch (err) {
			inviteError = readable(err, "Couldn't send the invite. Try again.");
		} finally {
			busy = false;
			warnInvite = false;
		}
	}
	async function askAccept(inv: Invite) {
		accepting = inv;
		counts = null;
		warnAccept = true;
		try {
			counts = await preview(inv);
		} catch (err) {
			warnAccept = false;
			toast(readable(err, "Couldn't read the lists. Try again."), { tone: 'danger' });
		}
	}
	async function accept() {
		if (!accepting) return;
		busy = true;
		try {
			await acceptInvite(accepting);
			toast('Lists merged. Both accounts now share one list.');
			warnAccept = false;
		} catch (err) {
			toast(readable(err, "Couldn't merge the lists. Accept again to finish."), { tone: 'danger' });
		} finally {
			busy = false;
		}
	}
	async function run(job: () => unknown, done: string) {
		try {
			await job();
			toast(done);
		} catch (err) {
			console.error(err);
			toast("Couldn't do that. Try again.", { tone: 'danger' });
		}
	}

	// ---- AI picks: the person's own Gemini key, on this device only
	let keyInput = $state('');
	let keyError = $state('');
	let testing = $state(false);
	let keyForm = $state<HTMLElement>();
	let aiSection = $state<HTMLElement>();
	async function saveKey(e: SubmitEvent) {
		e.preventDefault();
		keyError = '';
		testing = true;
		const key = keyInput.trim();
		try {
			setAiKey(key, await testKey(key)); // stored only once Google accepts it
			keyInput = '';
			toast('Key works. AI picks are ready.');
		} catch (err) {
			keyError = err instanceof AiError ? err.message : "Couldn't check that key. Try again.";
		} finally {
			testing = false;
		}
	}
	// "AI for As you liked": on the account, so every device follows it (homeai.svelte.ts)
	startHomeAi();
	let likedAi = $state(true);
	$effect(() => {
		likedAi = homeAi.likedAi;
	});
	async function saveLikedAi(on: boolean) {
		try {
			await setLikedAi(on);
			toast(on ? '"As you liked" uses AI picks' : '"As you liked" uses TMDB suggestions');
		} catch (err) {
			console.error(err);
			likedAi = homeAi.likedAi;
			toast("Couldn't save that. Try again.", { tone: 'danger' });
		}
	}
	// backup key: Groq, OpenAI or OpenRouter, told apart by its prefix
	let spareInput = $state('');
	let spareError = $state('');
	let spareTesting = $state(false);
	const spareName = $derived(providerOf(spareKey.key)?.name ?? '');
	async function saveSpare(e: SubmitEvent) {
		e.preventDefault();
		const key = spareInput.trim();
		const p = providerOf(key);
		spareError = '';
		if (!p) return void (spareError = 'Paste a Groq (gsk_…), OpenAI (sk-…) or OpenRouter (sk-or-…) key.');
		spareTesting = true;
		try {
			setSpareKey(key, await testSpare(key));
			spareInput = '';
			toast(`${p.name} key works. It's your backup now.`);
		} catch (err) {
			spareError = err instanceof AiError && err.kind === 'rejected' ? `${p.name} didn't accept that key.` : err instanceof AiError ? err.message : "Couldn't check that key. Try again.";
		} finally {
			spareTesting = false;
		}
	}
	function removeKey() {
		clearAiKey();
		toast('Gemini key removed from this device');
	}
	// Emojify: one tidy list; each detail (key, photo, linking, download) opens on its own screen with a back arrow
	type View = 'main' | 'key' | 'spare' | 'photo' | 'link' | 'data';
	let view = $state<View>('main');
	$effect(() => {
		if (!open) view = 'main';
	});
	// the APK download: Android browsers only, not inside the installed app (standalone, or opened by the APK)
	const getApp =
		/Android/i.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches && !document.referrer.startsWith('android-app://');
	const TITLES: Record<View, string> = { main: '', key: 'Gemini key', spare: 'Backup key', photo: 'Profile photo', link: 'Linked account', data: 'Import & download' };
	// opened from the AI tab: straight to the key screen
	$effect(() => {
		if (open && sheet.focus === 'ai') view = 'key';
	});
	// opened from the AI tab: show this section
	$effect(() => {
		if (!open || sheet.focus !== 'ai' || !aiSection) return;
		sheet.focus = '';
		const el = aiSection;
		setTimeout(() => {
			el.scrollIntoView({ behavior: 'smooth', block: 'center' });
			el.querySelector('input')?.focus({ preventScroll: true });
		}, 250); // after the sheet's open animation
	});

	async function signOut() {
		open = false;
		clearAiKey(); // a shared device must not keep someone's key
		clearSpareKey();
		(await import('#lib/fit.js')).clearFits(); // a shared device must not keep someone's AI answers
		await logOut();
		// delete this device's copy of the data, then a full reload: the stopped Firestore can't be reused
		await (await import('#lib/db.js')).clearLocalCopy();
		location.assign('/');
	}
	let guide = $state(false);
</script>

{#if session.user}
	<Modal bind:open title="Your account" sheet overlay={!!(p?.cover || photo)}>
		<div class="who">
			{#if p?.cover || photo}
				<!-- Emojify: the cover they chose (a title's backdrop) behind this row; none set: their photo, frosted -->
				<div class="who-bg" class:sharp={!!p?.cover} aria-hidden="true">
					{#if p?.cover}<img src={p.cover.backdrop} alt="" />{:else if photo && isVideo(photo)}<video src={photo} muted loop playsinline autoplay></video>{:else}<img src={photo} alt="" referrerpolicy="no-referrer" />{/if}
				</div>
			{/if}
			<Avatar src={photo} {name} size={64} />
			<div>
				<p class="name">{name}</p>
				<p class="ds-dim ds-small">{session.user.email}</p>
			</div>
			{#if view === 'main'}
				<button class="e-edit" onclick={() => (view = 'photo')}><PaperIcon name="edit" size={18} /> Edit photo</button>
			{/if}
		</div>

			{#if view === 'main'}
				{#if !aiKey.key}
					<!-- the one thing a new person needs: a free key for AI picks -->
					<button class="e-hero" onclick={() => (view = 'key')}>
						<PaperIcon name="keyhole" size={32} />
						<span><b>Turn on AI picks</b><small>Get a free Gemini key in a minute</small></span>
						<span class="chev" aria-hidden="true">›</span>
					</button>
				{/if}

				<p class="e-group">AI</p>
				<div class="e-list">
					<button class="li" onclick={() => (view = 'key')}
						><PaperIcon name="keyhole" size={22} /><span class="lt">Gemini key</span>
						<span class="lv" class:ok={!!aiKey.key} class:warn={!aiKey.key}>{aiKey.key ? 'Works' : 'Not set'}</span><span class="chev" aria-hidden="true">›</span></button
					>
					<button class="li" onclick={() => (view = 'spare')}
						><PaperIcon name="shield" size={22} /><span class="lt">Backup key</span>
						<span class="lv" class:ok={!!spareKey.key}>{spareKey.key ? spareName : 'None'}</span><span class="chev" aria-hidden="true">›</span></button
					>
					{#if hasAi()}
						<div class="li">
							<PaperIcon name="heart" size={22} /><span class="lt">AI for “As you liked”</span>
							<Toggle label="AI for As you liked" bind:checked={likedAi} onchange={(v: boolean) => saveLikedAi(v)} />
						</div>
					{/if}
				</div>

				<p class="e-group">Privacy & sharing</p>
				<div class="e-list">
					<div class="li">
						<PaperIcon name="lock" size={22} /><span class="lt">Show my reviews</span>
						<Toggle label="Show my reviews" bind:checked={reviewsPublic} onchange={(v: boolean) => save({ reviewsPublic: v }, v ? 'Your reviews are public' : 'Your reviews are private')} />
					</div>
					<div class="li">
						<PaperIcon name="globe" size={22} /><span class="lt">Let people find me</span>
						<Toggle label="Let people find me" bind:checked={discoverable} onchange={(v: boolean) => save({ discoverable: v }, v ? 'People can find you' : "You're hidden from search")} />
					</div>
					<button class="li" onclick={() => (view = 'link')}
						><PaperIcon name="link" size={22} /><span class="lt">Linked account</span>
						{#if share.incoming.length && !other}<span class="badge">{share.incoming.length}</span>{/if}
						<span class="lv" class:ok={!!other}>{other ? 'Linked' : 'Not linked'}</span><span class="chev" aria-hidden="true">›</span></button
					>
				</div>

				<p class="e-group">App <span>· this device</span></p>
				<div class="e-list">
					<label class="li"
						><PaperIcon name="star" size={22} /><span class="lt">Mode</span>
						<select class="pick" bind:value={prefs.mode}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label
					>
					<div class="li"><PaperIcon name="wand" size={22} /><span class="lt">Animations & effects</span><Toggle label="Animations and effects" bind:checked={prefs.effects} /></div>
					<div class="li"><PaperIcon name="play" size={22} /><span class="lt">Autoplay trending</span><Toggle label="Autoplay trending" bind:checked={prefs.autoplay} /></div>
					<div class="li"><PaperIcon name="wand" size={22} /><span class="lt">Logo bot pop-ups</span><Toggle label="Logo bot pop-ups" bind:checked={prefs.bot} /></div>
					{#if getApp}
						<a class="li" href="/emojify.apk" download
							><PaperIcon name="rocket" size={22} /><span class="lt">Get the Android app<span class="ds-small ds-dim hint">Allow installs from your browser if asked</span></span><span class="chev" aria-hidden="true">›</span></a
						>
					{/if}
				</div>

				<p class="e-group">Data</p>
				<div class="e-list">
					<button class="li" onclick={() => (view = 'data')}
						><PaperIcon name="folder" size={22} /><span class="lt">Import & download</span><span class="lv">{list.items.length} titles</span><span class="chev" aria-hidden="true">›</span></button
					>
				</div>

				<button class="e-out" onclick={signOut}>Sign out</button>
				<p class="tmdb ds-small ds-dim">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
			{:else}
				<button class="e-back" onclick={() => (view = 'main')}><span aria-hidden="true">‹</span> {TITLES[view]}</button>

				{#if view === 'key'}
					<div class="keyhow">
						<p class="kh-title">🔑 How to get your free key</p>
						<ol>
							<li>Open Google AI Studio and sign in with Google</li>
							<li>Tap <b>Create API key</b>, then copy it</li>
							<li>Paste it in the field below</li>
						</ol>
						<a class="kh-go" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Open aistudio.google.com ↗</a>
						<button type="button" class="kh-how" onclick={() => (guide = true)}>▶ Watch how</button>
					</div>
					<div class="e-pane" bind:this={aiSection}>
						{#if aiKey.key}
							<div class="e-status"><span>✅ Key works <span class="ds-dim">(…{aiKey.key.slice(-4)})</span></span><button onclick={removeKey}>Remove</button></div>
						{:else}
							<form bind:this={keyForm} class="e-form" onsubmit={saveKey}>
								<input type="password" bind:value={keyInput} aria-label="Your Gemini API key" placeholder="Paste your Gemini API key" autocomplete="off" spellcheck="false" />
								<button class="go" disabled={testing || !keyInput.trim()}>{testing ? 'Testing…' : 'Save'}</button>
							</form>
							{#if keyError}<p class="error ds-small" role="alert">{keyError}</p>{/if}
						{/if}
						<p class="e-note">It's free. The key stays on this device and is sent only to Google. When you ask for picks, your titles, ratings and notes are sent to Google with it.</p>
					</div>
				{:else if view === 'spare'}
					<div class="e-pane">
						{#if spareKey.key}
							<div class="e-status">
								<span>✅ {spareName} key works <span class="ds-dim">(…{spareKey.key.slice(-4)})</span></span>
								<button onclick={() => (clearSpareKey(), toast('Backup key removed from this device'))}>Remove</button>
							</div>
						{:else}
							<form class="e-form" onsubmit={saveSpare}>
								<input type="password" bind:value={spareInput} aria-label="Backup API key" placeholder="Groq, OpenAI or OpenRouter key" autocomplete="off" spellcheck="false" />
								<button class="go" disabled={spareTesting || !spareInput.trim()}>{spareTesting ? 'Testing…' : 'Save'}</button>
							</form>
							{#if spareError}<p class="error ds-small" role="alert">{spareError}</p>{/if}
						{/if}
						<p class="e-note">Used when Gemini is busy or fails, or on its own without Gemini. It stays on this device and is sent only to that provider.</p>
					</div>
				{:else if view === 'photo'}
					<div class="e-pane">
						<form bind:this={form} class="e-form" onsubmit={savePhoto}>
							<input type="url" bind:value={link} aria-label="Photo link" maxlength={PHOTO_MAX} placeholder="https://…/me.gif" autocomplete="off" inputmode="url" />
							<button class="go" disabled={checking || !link.trim()}>{checking ? 'Checking…' : 'Save'}</button>
						</form>
						{#if linkError}<p class="error ds-small" role="alert">{linkError}</p>{/if}
						<p class="e-note">Paste a link to an image, GIF or video (.mp4 / .webm).</p>
						{#if p?.photoCustom}<button type="button" class="e-plain" onclick={resetPhoto}>Use my Google photo</button>{/if}
					</div>
				{:else if view === 'link'}
					<div class="e-pane">
						{#if other}
							<p>Shared with <b class="mail">{other}</b>. Both accounts see and edit the same list, reviews and folders.</p>
						{:else}
							{#each share.incoming as inv (inv.id)}
								<div class="e-card">
									<p><b>{inv.fromName}</b> <span class="mail ds-dim">({inv.fromEmail})</span> wants to share a list with you.</p>
									<div class="acts">
										<button class="go" onclick={() => askAccept(inv)}>Accept</button>
										<button onclick={() => run(() => dropInvite(inv), 'Invite declined')}>Decline</button>
									</div>
								</div>
							{/each}
							{#each share.sent as inv (inv.id)}
								<div class="e-status">
									<span class="ds-small">Sent to <b class="mail">{inv.to}</b></span>
									<button onclick={() => run(() => dropInvite(inv), 'Invite cancelled')}>Cancel</button>
								</div>
							{/each}
							<form bind:this={inviteForm} class="e-form" onsubmit={askInvite}>
								<input type="email" bind:value={inviteTo} aria-label="Your other account's email" placeholder="other.account@gmail.com" autocomplete="off" />
								<button class="go" disabled={!inviteTo.trim()}>Invite</button>
							</form>
							{#if inviteError}<p class="error ds-small" role="alert">{inviteError}</p>{/if}
							<p class="e-note">Manage this same list, reviews and folders from another of your accounts. You can link one account.</p>
						{/if}
					</div>
				{:else if view === 'data'}
					<div class="e-list">
						{#each ['csv', 'xlsx', 'json'] as const as f (f)}
							<button class="li" disabled={exporting || !list.ready || !list.items.length} onclick={() => saveList(f)}
								><PaperIcon name="note" size={22} /><span class="lt">{f === 'xlsx' ? 'Excel' : f.toUpperCase()}</span><span class="lv">.{f}</span><span class="chev" aria-hidden="true">↓</span></button
							>
						{/each}
					</div>
					<p class="e-note">{list.items.length} titles with status, ratings, notes and folders.</p>
					<p class="e-group">Import</p>
					<div class="e-list">
						<button class="li" disabled={!list.ready} onclick={() => (importing = true)}
							><PaperIcon name="send" size={22} /><span class="lt">Import a list</span><span class="lv">IMDb, MyAnimeList…</span><span class="chev" aria-hidden="true">›</span></button
						>
					</div>
				{/if}
			{/if}
	</Modal>

	<KeyGuide bind:open={guide} />
	<ImportSheet bind:open={importing} />

	<Modal bind:open={warnInvite} title="Share your list?">
		<ul class="warn">
			<li>If <b class="mail">{inviteTo.trim()}</b> accepts, its list merges into yours.</li>
			<li>When a title is in both lists, the <b>newest change is kept</b> and the other is lost.</li>
			<li>Both accounts can then change everything.</li>
			<li><b>This can't be undone.</b></li>
		</ul>
		<div class="acts">
			<button class="go" disabled={busy} onclick={invite}>{busy ? 'Sending…' : 'Send invite'}</button>
			<button onclick={() => (warnInvite = false)}>Cancel</button>
		</div>
	</Modal>

	<Modal bind:open={warnAccept} title="Merge your lists?">
		{#if counts}
			<ul class="warn">
				<li>Your list has <b>{counts.mine}</b> titles, {accepting?.fromName ?? 'theirs'} has <b>{counts.theirs}</b>; <b>{counts.both}</b> are in both.</li>
				<li>For titles in both, the <b>newest change is kept</b>.</li>
				<li>Folders with the same name become one.</li>
				<li>From now on this account uses the shared list. <b>This can't be undone.</b></li>
			</ul>
		{:else}
			<p class="ds-dim">Counting titles…</p>
		{/if}
		<div class="acts">
			<button class="go" disabled={busy || !counts} onclick={accept}>{busy ? 'Merging…' : 'Merge lists'}</button>
			<button disabled={busy} onclick={() => (warnAccept = false)}>Cancel</button>
		</div>
	</Modal>
{/if}

<style>
	.tmdb {
		margin: var(--ds-s5) 0 0;
		text-align: center;
	}
	.who {
		display: flex;
		align-items: center;
		gap: var(--ds-s4);
	}
	.who > div {
		min-width: 0;
	}
	p {
		margin: 0;
	}
	.name {
		font: var(--ds-t-h2);
	}
	.who .ds-small {
		overflow-wrap: anywhere;
	}
	.go {
		flex: none;
		padding: 0 var(--ds-s4);
		background: var(--sk-pri);
		color: var(--sk-on-pri);
		font-weight: var(--ds-w-heavy);
	}
	.error {
		color: var(--ds-danger);
		font-weight: var(--ds-w-bold);
	}
	.pick {
		min-height: 44px;
		padding: 0 var(--ds-s3);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--ds-r-pill);
		background: var(--sk-card);
		color: var(--sk-ink);
		font: inherit;
		font-weight: var(--ds-w-bold);
	}
	.pick:focus-visible {
		outline: var(--ds-focus);
		outline-offset: 2px;
	}
	.mail {
		overflow-wrap: anywhere;
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ds-s2);
		margin-top: var(--ds-s4);
	}
	.acts button {
		padding: var(--ds-s2) var(--ds-s4);
	}
	.warn {
		display: grid;
		gap: var(--ds-s2);
		margin: 0;
		padding-left: var(--ds-s5);
	}

	/* Emojify: shared bits of the grouped settings list (the list itself is the .e-* rules below) */
	:global([data-theme='emojify']) .name {
		font-weight: 600;
		font-size: 17px;
		line-height: 22px;
	}
	:global([data-theme='emojify']) .go,
	:global([data-theme='emojify']) .acts button {
		min-height: 40px;
		border: 0;
		border-radius: 12px;
		box-shadow: none;
		font-weight: 500;
		font-size: 14px;
	}
	:global([data-theme='emojify']) .go {
		color: #1a1a1a;
	}
	:global([data-theme='emojify']) .acts button:not(.go) {
		background: var(--sk-card);
		color: var(--sk-ink);
	}
	:global([data-theme='emojify']) .pick {
		min-height: 36px;
		padding: 0 var(--ds-s3);
		border: 0;
		border-radius: 10px;
		background: var(--sk-card);
		font-weight: 500;
		font-size: 14px;
	}
	:global([data-theme='emojify']) .error {
		font-weight: 400;
	}

	.who-bg {
		display: none;
	}
	:global([data-theme='emojify']) .who:has(.who-bg) {
		position: relative;
		isolation: isolate;
		align-items: flex-end;
		min-height: 150px;
		margin: 0 calc(-1 * var(--ds-s5));
		/* room for the see-through header on top */
		padding: calc(52px + env(safe-area-inset-top) + var(--ds-s4)) var(--ds-s5) 8px;
		color: #fff;
	}
	/* the avatar's top lines up with the name; its bottom pokes a little out of the cover */
	:global([data-theme='emojify']) .who:has(.who-bg) > :global(.av) {
		position: relative;
		z-index: 1;
		margin-bottom: -30px;
		border-radius: 50%;
		box-shadow: 0 0 0 3px var(--ds-bg);
	}
	:global([data-theme='emojify']) .who:has(.who-bg) + :is(.e-hero, .e-group) {
		margin-top: 40px; /* clears the avatar hanging out of the cover */
	}
	:global([data-theme='emojify']) .who .ds-dim {
		color: rgb(255 255 255 / 0.7);
	}
	:global([data-theme='emojify']) .who-bg {
		display: block;
		position: absolute;
		inset: 0;
		z-index: -1;
		overflow: hidden;
	}
	/* a soft blur that grows toward the bottom, so the name and email read on any cover */
	:global([data-theme='emojify']) .who-bg::before {
		content: '';
		position: absolute;
		inset: 35% 0 0;
		z-index: 1;
		-webkit-backdrop-filter: blur(12px);
		backdrop-filter: blur(12px);
		-webkit-mask: linear-gradient(transparent, #000 70%);
		mask: linear-gradient(transparent, #000 70%);
	}
	:global([data-theme='emojify']) .who-bg :is(img, video) {
		position: absolute;
		inset: -32px;
		width: calc(100% + 64px);
		height: calc(100% + 64px);
		object-fit: cover;
		filter: blur(24px) saturate(1.3);
	}
	:global([data-theme='emojify']) .who-bg.sharp :is(img, video) {
		inset: 0;
		width: 100%;
		height: 100%;
		filter: none;
	}
	:global([data-theme='emojify']) .who-bg.sharp::after {
		background: linear-gradient(rgb(0 0 0 / 0.25), rgb(0 0 0 / 0.7));
	}
	:global([data-theme='emojify']) .who-bg::after {
		content: '';
		position: absolute;
		inset: 0;
		background: rgb(0 0 0 / 0.55);
	}
	.keyhow {
		display: grid;
		gap: var(--ds-s2);
		margin: 0;
		padding: 0; /* flush with the section: no inset card */
	}
	.keyhow p {
		margin: 0;
	}
	.kh-title {
		font-weight: 600;
		font-size: 15px;
	}
	.keyhow ol {
		margin: 0;
		padding-left: 1.3em;
		font-size: 14px;
		line-height: 22px;
	}
	.kh-go,
	.kh-how {
		display: grid;
		place-items: center;
		min-height: 48px;
		border: 0;
		border-radius: 12px;
		box-shadow: none;
		font-weight: 500;
		font-size: 14px;
		text-decoration: none;
	}
	.kh-go {
		background: var(--sk-pri);
		color: #1a1a1a;
	}
	.kh-how {
		background: var(--sk-card);
		color: var(--sk-ink);
	}

	/* ---- Emojify: a grouped settings list; details open on their own screen ---- */
	.e-edit {
		flex: none;
		margin-left: auto !important;
		align-self: flex-end;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 36px;
		padding: 0 14px;
		border: 0;
		border-radius: var(--ds-r-pill);
		box-shadow: none;
		background: rgb(255 255 255 / 0.18);
		-webkit-backdrop-filter: blur(12px);
		backdrop-filter: blur(12px);
		color: #fff;
		font-size: 13px;
		font-weight: 500;
	}
	.e-hero {
		display: flex;
		align-items: center;
		gap: var(--ds-s3);
		width: 100%;
		margin-top: var(--ds-s4);
		padding: var(--ds-s4);
		border: 0;
		border-radius: 16px;
		box-shadow: none;
		background: var(--sk-pri);
		color: #1a1a1a;
		text-align: left;
	}
	.e-hero span:not(.chev) {
		display: grid;
		flex: 1;
		font-size: 15px;
	}
	.e-hero small {
		font-size: 13px;
		opacity: 0.75;
	}
	.e-hero .chev {
		color: inherit;
	}
	.e-group {
		margin: var(--ds-s5) 0 var(--ds-s2);
		padding-left: var(--ds-s1);
		color: var(--sk-dim);
		font-size: 12px;
		font-weight: 500;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.e-group span {
		letter-spacing: 0;
		text-transform: none;
	}
	.e-list {
		display: grid;
		overflow: hidden;
		border-radius: 14px;
		background: var(--ds-fill);
	}
	.li {
		display: flex;
		align-items: center;
		gap: var(--ds-s3);
		width: 100%;
		min-height: 52px;
		margin: 0;
		padding: 0 var(--ds-s4);
		border: 0;
		border-radius: 0;
		box-shadow: none;
		background: none;
		color: var(--sk-ink);
		font: inherit;
		font-size: 15px;
		text-align: left;
	}
	.li + .li {
		box-shadow: inset 0 1px 0 var(--sk-soft);
	}
	button.li:active:not(:disabled) {
		translate: none;
		background: rgb(127 127 127 / 0.12);
	}
	.lt {
		flex: 1;
		min-width: 0;
	}
	a.li {
		text-decoration: none;
	}
	.hint {
		display: block;
	}
	.lv {
		color: var(--sk-dim);
		font-size: 14px;
		white-space: nowrap;
	}
	.lv.ok {
		color: #2fb36b;
	}
	.lv.warn {
		color: #d9a400;
	}
	.chev {
		color: var(--sk-dim);
		font-size: 20px;
		line-height: 1;
	}
	.badge {
		display: grid;
		place-items: center;
		min-width: 20px;
		height: 20px;
		padding: 0 6px;
		border-radius: 10px;
		background: #ff5fa8;
		color: #fff;
		font-size: 12px;
		font-weight: 600;
	}
	.li .pick {
		width: auto;
		height: 32px;
		min-height: 0;
		padding: 0 var(--ds-s1);
		border: 0;
		box-shadow: none;
		background: none;
		color: var(--sk-dim);
		font-size: 14px;
	}
	.e-out {
		width: 100%;
		min-height: 52px;
		margin-top: var(--ds-s5);
		border: 0;
		border-radius: 14px;
		box-shadow: none;
		background: var(--ds-fill);
		color: var(--ds-danger);
		font-size: 15px;
		font-weight: 500;
	}
	.e-back {
		display: inline-flex;
		align-items: center;
		gap: var(--ds-s2);
		margin: var(--ds-s3) 0 var(--ds-s4);
		padding: 0;
		border: 0;
		box-shadow: none;
		background: none;
		color: var(--sk-ink);
		font-size: 17px;
		font-weight: 600;
	}
	.e-back span {
		font-size: 26px;
		line-height: 1;
	}
	.e-pane {
		display: grid;
		gap: var(--ds-s3);
	}
	.keyhow + .e-pane {
		margin-top: var(--ds-s4);
	}
	.e-form {
		display: flex;
		gap: var(--ds-s2);
	}
	.e-form input {
		flex: 1;
		min-width: 0;
		height: 48px;
		padding: 0 var(--ds-s3);
		border: 0;
		border-radius: 12px;
		background: var(--ds-fill);
		color: var(--sk-ink);
		font-size: 16px;
		outline: none;
	}
	.e-form input:focus {
		box-shadow: inset 0 0 0 2px var(--sk-acc);
	}
	.e-form .go,
	.e-card .go {
		min-height: 48px;
		padding: 0 var(--ds-s5);
		border: 0;
		border-radius: 12px;
		box-shadow: none;
		background: var(--sk-pri);
		color: #1a1a1a;
		font-weight: 500;
	}
	.e-status {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--ds-s3);
		min-height: 52px;
		padding: 0 var(--ds-s2) 0 var(--ds-s4);
		border-radius: 14px;
		background: var(--ds-fill);
	}
	.e-status button,
	.e-card .acts button:not(.go) {
		min-height: 36px;
		padding: 0 14px;
		border: 0;
		border-radius: 10px;
		box-shadow: none;
		background: var(--sk-card);
		color: var(--sk-ink);
		font-size: 13px;
		font-weight: 500;
	}
	.e-card {
		display: grid;
		gap: var(--ds-s3);
		padding: var(--ds-s4);
		border-radius: 14px;
		background: var(--ds-fill);
	}
	.e-card .acts {
		display: flex;
		gap: var(--ds-s2);
	}
	.e-card .go {
		min-height: 36px;
		border-radius: 10px;
	}
	.e-note {
		margin: var(--ds-s2) 0 0;
		padding: 0 var(--ds-s1);
		color: var(--sk-dim);
		font-size: 13px;
		line-height: 18px;
	}
	.e-plain {
		justify-self: start;
		padding: 0;
		border: 0;
		box-shadow: none;
		background: none;
		color: var(--sk-ink);
		font-size: 14px;
		font-weight: 500;
		text-decoration: underline;
	}
	.e-back ~ .keyhow {
		padding: var(--ds-s4);
		border-radius: 16px;
		background: var(--ds-fill);
	}
</style>
