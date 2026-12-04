// The interface: editing history, running operations, search, and everything around the text.

(() => {
	'use strict';

	const { ops, count, replaceAll } = TextMaster;

	const $ = id => document.getElementById(id);
	const text = $('text'), bar = $('bar'), row = $('ops'), query = $('q'), status = $('status'), form = $('replace');
	const calm = matchMedia('(prefers-reduced-motion: reduce)');
	const mac = /Mac|iPhone|iPad/.test(navigator.platform);

	/* Undo history.
	   A scripted edit wipes the browser's own undo stack, and the one API that keeps it
	   (execCommand insertText) takes seconds on a long FASTA file. So the history lives here.
	   An entry holds only the span that changed, which keeps it small on large text. */

	const HISTORY_ENTRIES = 300;
	const HISTORY_CHARS = 2e7;
	const past = [], future = [];
	let base = text.value; // the text as of the newest entry
	let typing = 0;        // timer that closes the current run of typing
	let typingSince = 0;
	let selBefore = [0, 0];

	const selection = () => [text.selectionStart, text.selectionEnd];

	function diff(a, b) {
		const short = Math.min(a.length, b.length);
		let head = 0;
		while (head < short && a.charCodeAt(head) === b.charCodeAt(head)) head++;
		let tail = 0;
		while (tail < short - head && a.charCodeAt(a.length - 1 - tail) === b.charCodeAt(b.length - 1 - tail)) tail++;
		return { at: head, del: a.slice(head, a.length - tail), ins: b.slice(head, b.length - tail) };
	}

	// Records everything since the last entry as one step.
	function commit(before = selBefore) {
		clearTimeout(typing);
		typing = 0;
		const now = text.value;
		if (now === base) return;
		past.push({ ...diff(base, now), before, after: selection() });
		future.length = 0;
		base = now;

		let chars = 0;
		for (let i = past.length - 1; i > 0; i--) {
			chars += past[i].del.length + past[i].ins.length;
			if (chars > HISTORY_CHARS || past.length - i >= HISTORY_ENTRIES) {
				past.splice(0, i);
				break;
			}
		}
	}

	// Replaces a span and sets the selection, with the view held at `top`.
	// Firefox scrolls to the caret a moment after any scripted selection change, hence the second restore.
	// ponytail: undo and redo keep the view still as well; scrolling to a change that is off screen
	// would need the caret's position, which a textarea only gives up to a hidden mirror element.
	function put(value, start, end, sel, top = text.scrollTop) {
		text.setRangeText(value, start, end);
		text.setSelectionRange(...sel);
		text.scrollTop = top;
		requestAnimationFrame(() => (text.scrollTop = top));
	}

	function step(from, to, undoing) {
		commit();
		const entry = from.pop();
		if (!entry) return;
		const [value, old, sel] = undoing ? [entry.del, entry.ins, entry.before] : [entry.ins, entry.del, entry.after];
		put(value, entry.at, entry.at + old.length, sel);
		to.push(entry);
		base = text.value;
		changed();
	}

	const undo = () => step(past, future, true);
	const redo = () => step(future, past, false);
	$('undo').addEventListener('click', undo);
	$('redo').addEventListener('click', redo);

	// The one way the app itself changes the text: a single undo step, view left where it was
	// unless the caller says where it should go.
	function edit(start, end, value, sel, top) {
		commit();
		const before = selection();
		put(value, start, end, sel, top);
		commit(before);
		changed();
	}

	text.addEventListener('beforeinput', e => {
		if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') {
			e.preventDefault();
			e.inputType === 'historyUndo' ? undo() : redo();
		} else if (!typing) selBefore = selection();
	});

	text.addEventListener('input', () => {
		// A run of typing becomes one step when it pauses, or every few seconds if it does not.
		const now = performance.now();
		if (!typing) typingSince = now;
		clearTimeout(typing);
		if (now - typingSince > 2500) commit();
		else typing = setTimeout(commit, 500);
		changed();
	});

	/* Status capsule: counts, and short messages that take their place for a moment. */

	let sayTimer = 0;

	// Lets the capsule glide between the widths of what it shows.
	function morph(change) {
		const from = status.hidden ? 0 : status.offsetWidth;
		change();
		const to = status.hidden ? 0 : status.offsetWidth;
		if (from && to && from !== to && !calm.matches) {
			status.animate({ width: [`${from}px`, `${to}px`] }, { duration: 320, easing: 'cubic-bezier(.2, .9, .3, 1)' });
		}
	}

	function say(message, tone = 'ok') {
		morph(() => {
			$('say').textContent = message;
			status.dataset.say = tone;
			status.hidden = false;
		});
		clearTimeout(sayTimer);
		sayTimer = setTimeout(() => morph(() => {
			delete status.dataset.say;
			status.hidden = !$('stats').firstChild;
		}), tone === 'ok' ? 1600 : 3200);
	}

	const plural = (n, unit) => `<span><b>${n.toLocaleString()}</b> ${unit}${n === 1 ? '' : 's'}</span>`;

	let countTimer = 0;

	function showCounts() {
		countTimer = 0;
		const [a, b] = selection();
		const c = count(a === b ? text.value : text.value.slice(a, b));
		const parts = c.seq
			? [`<span><b>${c.seq.bases.toLocaleString()}</b> bp</span>`, `<span><b>${(c.seq.gc * 100).toFixed(1)}%</b> GC</span>`, c.seq.records > 1 ? plural(c.seq.records, 'sequence') : '']
			: [plural(c.chars, 'char'), plural(c.words, 'word'), plural(c.lines, 'line'), plural(c.sentences, 'sentence')];
		$('stats').innerHTML = c.chars ? (a === b ? '' : '<em>Selected</em>') + parts.join('') : '';
		if (!status.dataset.say) status.hidden = !c.chars;
	}

	// Counting is a pass over the whole text, so on very long text it waits for a pause.
	function queueCounts() {
		clearTimeout(countTimer);
		countTimer = setTimeout(showCounts, text.textLength > 3e5 ? 200 : 0);
	}

	document.addEventListener('selectionchange', () => {
		if (document.activeElement === text) queueCounts();
	});

	/* Keeping the text between visits. What is saved is what is in the pad, unless that is
	   too large to store. A new visit starts empty and offers the saved text back while the
	   pad stays empty. Storage can be unavailable (private windows), hence the guards. */

	let leftover = '';
	let saveTimer = 0;
	let fileName = '';

	try {
		leftover = localStorage.getItem('tm.text') || '';
	} catch { }

	function save() {
		saveTimer = 0;
		try {
			if (text.value && text.textLength <= 2e6) localStorage.setItem('tm.text', text.value);
			else localStorage.removeItem('tm.text');
		} catch { }
	}

	addEventListener('pagehide', () => {
		if (saveTimer) save();
	});

	// Brings every control in line with the text.
	function sync() {
		const empty = !text.value;
		$('undo').disabled = !past.length && !typing;
		$('redo').disabled = !future.length || !!typing;
		for (const id of ['clear', 'save', 'copy']) $(id).disabled = empty;
		$('restore').hidden = !empty || !leftover;
		queueCounts();
	}

	function changed() {
		clearTimeout(saveTimer);
		saveTimer = setTimeout(save, 400);
		sync();
	}

	/* Operations */

	const COPY_FAILED = 'The browser blocked copying';

	async function copy(value) {
		try {
			await navigator.clipboard.writeText(value);
			return true;
		} catch { }
		// Pages served without HTTPS have no clipboard API; the old command still works there.
		const focused = document.activeElement;
		const helper = Object.assign(document.createElement('textarea'), { value, readOnly: true });
		helper.style.cssText = 'position:fixed;opacity:0';
		document.body.append(helper);
		helper.select();
		let ok = false;
		try {
			ok = document.execCommand('copy');
		} catch { }
		helper.remove();
		focused.focus();
		return ok;
	}

	// The selection when there is one, otherwise the whole text.
	function target() {
		const [a, b] = selection();
		return a === b ? { start: 0, end: text.textLength, source: text.value, picked: false } : { start: a, end: b, source: text.value.slice(a, b), picked: true };
	}

	// Runs fn on the target, puts the result in its place and on the clipboard.
	// `did` adds what happened to the message, for operations that have something to report.
	function transform(fn, did) {
		const { start, end, source, picked } = target();
		if (!source) return say('Nothing to change yet', 'warn');
		let result;
		try {
			result = fn(source);
		} catch (error) {
			return say(error.message, 'error');
		}
		if (result !== source) {
			// A selection stays selected so another operation can follow; otherwise the caret holds its place.
			const caret = text.selectionStart === end ? result.length : Math.min(text.selectionStart, result.length);
			edit(start, end, result, picked ? [start, start + result.length] : [caret, caret]);
		}
		copy(result).then(ok => {
			if (!ok) return say(COPY_FAILED, 'error');
			const copied = picked ? 'selection copied' : 'copied';
			const lead = did ? did() : result === source ? 'No change' : '';
			say(lead ? `${lead}, ${copied}` : copied[0].toUpperCase() + copied.slice(1));
		});
		return true;
	}

	const isField = el => el.matches('input[type="text"], input[type="search"]');

	// Clicking the bars must not take focus, or the selection, away from the text.
	addEventListener('mousedown', e => {
		if (e.target.closest('.bar, .dock') && !isField(e.target)) e.preventDefault();
	});
	addEventListener('touchstart', () => { }, { passive: true }); // lets :active styles show on iOS

	row.addEventListener('click', e => {
		const chip = e.target.closest('[data-op]');
		if (!chip) return;
		if (transform(ops[chip.dataset.op])) {
			chip.dataset.done = '';
			setTimeout(() => delete chip.dataset.done, 400);
		}
		if (query.value) endSearch();
	});

	// A mouse wheel has no sideways axis, so let it scroll the row when the chips overflow.
	row.addEventListener('wheel', e => {
		if (e.deltaX || row.scrollWidth <= row.clientWidth) return;
		row.scrollLeft += e.deltaY;
		e.preventDefault();
	}, { passive: false });

	$('tabs').addEventListener('change', () => (row.scrollLeft = 0));

	const pressed = button => button.getAttribute('aria-pressed') === 'true';

	form.addEventListener('click', e => {
		const toggle = e.target.closest('.toggle');
		if (toggle) toggle.setAttribute('aria-pressed', !pressed(toggle));
	});

	form.addEventListener('submit', e => {
		e.preventDefault();
		const find = form.find.value;
		if (!find) return form.find.focus();
		let hits = 0;
		transform(source => {
			const { text: result, count: found } = replaceAll(source, find, form.with.value, { regex: pressed(form.regex), matchCase: pressed(form.matchCase) });
			if (!found) throw new Error('No matches');
			hits = found;
			return result;
		}, () => `Replaced ${hits.toLocaleString()}`);
	});

	/* Search across every operation */

	const chips = [...row.querySelectorAll('[data-op]')];
	const index = new Map(chips.map(chip => {
		const name = `${chip.closest('.panel').getAttribute('aria-label')} ${chip.textContent}`.toLowerCase();
		chip.dataset.group = chip.closest('.panel').getAttribute('aria-label');
		return [chip, { name, all: `${name} ${chip.title} ${chip.dataset.k || ''}`.toLowerCase() }];
	}));

	// A chip matches when every word of the query is in its name, description or keywords.
	// Matches by name are listed first, and the first one is what Enter runs.
	function search() {
		const terms = query.value.toLowerCase().split(/\s+/).filter(Boolean);
		let first = null, firstByName = null;
		for (const chip of chips) {
			const { name, all } = index.get(chip);
			const match = terms.every(term => all.includes(term));
			const byName = match && terms.every(term => name.includes(term));
			chip.hidden = !match;
			chip.style.order = byName ? -1 : '';
			chip.removeAttribute('data-first');
			if (match && !first) first = chip;
			if (byName && !firstByName) firstByName = chip;
		}
		first = firstByName || first;
		if (terms.length && first) first.setAttribute('data-first', '');
		bar.toggleAttribute('data-search', terms.length > 0);
		$('none').hidden = !terms.length || !!first;
		row.scrollLeft = 0;
	}

	function endSearch() {
		query.value = '';
		search();
		text.focus();
	}

	query.addEventListener('input', search);
	$('search').addEventListener('submit', e => {
		e.preventDefault();
		row.querySelector('[data-first]')?.click();
	});
	query.addEventListener('keydown', e => {
		if (e.key !== 'ArrowDown') return;
		e.preventDefault();
		row.querySelector('[data-first]')?.focus();
	});
	// Escape anywhere in the bar goes back to the text.
	bar.addEventListener('keydown', e => {
		if (e.key !== 'Escape') return;
		e.preventDefault();
		endSearch();
	});
	// Leaving the bar ends a search; switching windows does not.
	bar.addEventListener('focusout', e => {
		if (query.value && document.hasFocus() && !bar.contains(e.relatedTarget)) {
			query.value = '';
			search();
		}
	});

	/* Copy, download, clear, restore */

	$('copy').addEventListener('click', () => {
		const { source, picked } = target();
		copy(source).then(ok => (ok ? say(picked ? 'Selection copied' : 'Copied') : say(COPY_FAILED, 'error')));
	});

	function download() {
		const stamp = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 19).replace(/[T:]/g, '-');
		const link = Object.assign(document.createElement('a'), {
			href: URL.createObjectURL(new Blob([text.value], { type: 'text/plain;charset=utf-8' })),
			download: fileName || `textmaster-${stamp}.txt`,
		});
		document.body.append(link);
		link.click();
		link.remove();
		setTimeout(() => URL.revokeObjectURL(link.href), 1e4);
		say(`Downloaded ${link.download}`);
	}

	$('save').addEventListener('click', download);

	$('clear').addEventListener('click', () => {
		edit(0, text.textLength, '', [0, 0]);
		fileName = '';
		say('Cleared');
	});

	$('restore').addEventListener('click', () => {
		edit(0, 0, leftover, [leftover.length, leftover.length]);
		leftover = '';
	});

	/* Pasting and dropping */

	// Text copied from elsewhere tends to carry stray blank lines and trailing space. When a paste
	// becomes the whole document, tidy it: strip those, and on a single line the leading space too.
	function tidy(pasted) {
		const body = pasted.replace(/\r\n?/g, '\n').replace(/^(?:[^\S\n]*\n)+/, '').trimEnd();
		return body.includes('\n') ? body : body.trimStart();
	}

	text.addEventListener('paste', e => {
		const pasted = e.clipboardData?.getData('text/plain');
		const [a, b] = selection();
		if (!pasted || a !== 0 || b !== text.textLength) return;
		const body = tidy(pasted);
		if (body === pasted) return;
		e.preventDefault();
		edit(0, b, body, [body.length, body.length], 1e9); // to the end, where a native paste leaves the view
	});

	const hasFiles = e => e.dataTransfer?.types.includes('Files');

	let dropTimer = 0;

	// Without this, a file dropped on the page replaces it, taking the text with it.
	// dragover repeats for as long as the file is held over the window, so the cue
	// is switched off when the events stop; dragleave is not reliable across browsers.
	addEventListener('dragover', e => {
		if (!hasFiles(e)) return;
		e.preventDefault();
		$('app').dataset.drop = '';
		clearTimeout(dropTimer);
		dropTimer = setTimeout(() => delete $('app').dataset.drop, 600);
	});
	addEventListener('drop', async e => {
		if (!hasFiles(e)) return;
		e.preventDefault();
		clearTimeout(dropTimer);
		delete $('app').dataset.drop;
		const file = e.dataTransfer.files[0];
		if (!file) return;
		if (file.size > 2e7) return say(`${file.name} is too large to open here`, 'error');
		const content = (await file.text()).replace(/\r\n?/g, '\n');
		if (content.includes('\0')) return say(`${file.name} is not a text file`, 'error');
		edit(0, text.textLength, content, [0, 0], 0);
		fileName = file.name;
		say(`Opened ${file.name}`);
	});

	/* Keyboard */

	$('shortcut').textContent = mac ? '⌘K' : 'Ctrl K';

	// On a Mac only Command counts: Control+K and Control+Y are text-editing keys there.
	addEventListener('keydown', e => {
		if (!(mac ? e.metaKey : e.ctrlKey) || e.altKey) return;
		const key = e.key.toLowerCase();
		const inField = isField(e.target); // the small fields keep their own undo
		if (key === 'k') {
			query.focus();
			query.select();
		} else if (key === 's') {
			if (text.value) download();
		} else if (key === 'z' && !inField) {
			if (e.shiftKey) redo();
			else undo();
		} else if (key === 'y' && !inField && !mac) {
			redo();
		} else return;
		e.preventDefault();
	});

	/* Window */

	// The bar's material appears once text has scrolled under it.
	text.addEventListener('scroll', () => bar.toggleAttribute('data-over', text.scrollTop > 0), { passive: true });

	// Follow the visible viewport, so the bars stay on screen when a phone keyboard opens.
	// Pinch zoom also shrinks it; that case is left alone.
	const viewport = window.visualViewport;
	if (viewport) {
		const fit = () => {
			if (viewport.scale !== 1) return;
			document.documentElement.style.setProperty('--vh', `${viewport.height}px`);
			scrollTo(0, 0);
		};
		viewport.addEventListener('resize', fit);
		viewport.addEventListener('scroll', fit);
	}

	sync();

	// Offline use. Browsers offer this over HTTPS and on localhost only; from disk the request is refused.
	navigator.serviceWorker?.register('sw.js').catch(() => { });
})();
