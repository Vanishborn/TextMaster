// Text operations. Each one is a pure function from a string to a string.
// An operation that cannot apply throws an Error whose message is shown to the user.
// A plain script rather than a module, so the page also works when opened straight from disk.

(() => {
	'use strict';

	const mapLines = (s, fn) => s.split('\n').map(fn).join('\n');

	// List operations work on whole lines and leave a final line break where it was.
	const onLines = (s, fn) => {
		const end = s.endsWith('\n') ? '\n' : '';
		return fn((end ? s.slice(0, -1) : s).split('\n')).join('\n') + end;
	};

	/* Case */

	const WORD = /[\p{L}\p{N}]+(?:['\u2019][\p{L}\p{N}]+)*/gu;
	const CLOSERS = `["'\u201D\u2019)\\]]*`; // quotes and brackets that may follow a full stop
	const SENTENCE_END = new RegExp(`[.!?\u2026]${CLOSERS}\\s`);
	const LINE_FINISHED = new RegExp(`[.!?\u2026]${CLOSERS}\\s*$`);
	const CLAUSE_END = new RegExp(`[:.!?\u2026]${CLOSERS}\\s`);
	const SMALL = new Set('a an and as at but by for from in nor of on or the to with'.split(' '));

	const cap = w => {
		const [first] = w;
		return first.toUpperCase() + w.slice(first.length);
	};

	// In mixed-case text a capital after the first letter (DNA, mRNA, iPhone) is deliberate
	// and survives recasing. Text typed in all capitals carries no such signal.
	const keeper = s => (/\p{Ll}/u.test(s) ? w => /^.+\p{Lu}/u.test(w) : () => false);

	function sentence(s) {
		const keep = keeper(s);
		let start = true;
		return mapLines(s, line => {
			let last = 0;
			const out = line.replace(WORD, (w, i) => {
				if (SENTENCE_END.test(line.slice(last, i))) start = true;
				last = i + w.length;
				const word = keep(w) ? w : start ? cap(w.toLowerCase()) : w.toLowerCase();
				start = false;
				return word.replace(/^i(?=$|['\u2019])/, 'I');
			});
			// ponytail: a line under 60 characters, or one that finishes a sentence, ends its sentence;
			// a longer unfinished line is read as wrapped prose. Segment sentences properly if this misfires.
			if (line.length < 60 || LINE_FINISHED.test(line)) start = true;
			return out;
		});
	}

	function capitalized(s) {
		const keep = keeper(s);
		return s.replace(WORD, w => (keep(w) ? w : cap(w.toLowerCase())));
	}

	function title(s) {
		const keep = keeper(s);
		return mapLines(s, line => {
			const total = (line.match(WORD) || []).length;
			let n = 0;
			let last = 0;
			return line.replace(WORD, (w, i) => {
				// Small words stay lowercase except first, last, and after a colon or the end of a sentence.
				n++;
				const edge = n === 1 || n === total || CLAUSE_END.test(line.slice(last, i));
				last = i + w.length;
				if (keep(w)) return w;
				const lower = w.toLowerCase();
				return SMALL.has(lower) && !edge ? lower : cap(lower);
			});
		});
	}

	function alternating(s) {
		let upper = true;
		return s.replace(/\p{L}/gu, c => {
			if (c.toLowerCase() === c.toUpperCase()) return c;
			upper = !upper;
			return upper ? c.toUpperCase() : c.toLowerCase();
		});
	}

	const inverse = s => s.replace(/\p{L}/gu, c => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase()));

	/* Naming */

	// Words of a phrase or identifier: "foo bar", fooBar, foo_bar, XMLHttpRequest, sample1Name.
	// A digit stays with the letters before it, so gene symbols such as TP53BP1 remain one word.
	const idWords = line =>
		line
			.replace(/['\u2019]/g, '')
			.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
			.replace(/([\p{Lu}\p{N}])(\p{Lu}\p{Ll})/gu, '$1 $2')
			.match(/[\p{L}\p{N}]+/gu) || [];

	const naming = (glue, each) => s => mapLines(s, line => idWords(line).map(each).join(glue));

	/* Remove */

	// What typographic characters become in plain ASCII. Written as escapes because several are invisible.
	const PLAIN = [
		[/[\u2018\u2019\u201A\u201B\u2032\u2039\u203A]/g, "'"], // single quotes, prime, single angle quotes
		[/[\u201C\u201D\u201E\u201F\u2033\u00AB\u00BB]/g, '"'], // double quotes, double prime, angle quotes
		[/[\u2014\u2015]/g, '--'], // em dash, horizontal bar
		[/[\u2010-\u2013\u2212]/g, '-'], // hyphens, figure dash, en dash, minus sign
		[/\u2026/g, '...'], // ellipsis
		[/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, ' '], // no-break and typographic spaces
		[/[\u200B\u2060\uFEFF\u00AD]/g, ''], // zero-width space, word joiner, byte order mark, soft hyphen
	];

	const TAGS = /<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1\s*>|<\/?[a-z](?:[^>"']|"[^"]*"|'[^']*')*>|<![^>]*>/gi;

	/* Lines */

	// Natural order: file2 sorts before file10, and case does not split the list.
	const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

	function shuffle(lines) {
		for (let i = lines.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[lines[i], lines[j]] = [lines[j], lines[i]];
		}
		return lines;
	}

	/* Encode */

	function base64Encode(s) {
		const bytes = new TextEncoder().encode(s);
		let binary = '';
		for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
		return btoa(binary);
	}

	function base64Decode(s) {
		let binary;
		try {
			binary = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
		} catch {
			throw new Error('Not valid Base64');
		}
		try {
			return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, c => c.charCodeAt(0)));
		} catch {
			throw new Error('This Base64 holds binary data, not text');
		}
	}

	function urlDecode(s) {
		try {
			return decodeURIComponent(s);
		} catch {
			throw new Error('Not valid URL encoding');
		}
	}

	const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

	// The browser's own parser knows every named entity. Escaping "<" first keeps tags as text.
	const htmlUnescape = s => new DOMParser().parseFromString('x' + s.replace(/</g, '&lt;'), 'text/html').body.textContent.slice(1);

	// Re-indents JSON token by token instead of parsing it into values, so long numbers,
	// key order and string escapes come out exactly as they went in.
	function json(s, indent) {
		try {
			JSON.parse(s);
		} catch (e) {
			// Each engine words this differently; keep the part that says what and where.
			throw new Error('Not valid JSON: ' + e.message.replace(/^JSON\.parse: |^JSON Parse error: | is not valid JSON| of the JSON data| in JSON/g, ''));
		}
		const tokens = s.match(/"(?:[^"\\]|\\.)*"|[{}[\],:]|[^\s{}[\],:"]+/g);
		const isOpen = t => t === '{' || t === '[';
		const isClose = t => t === '}' || t === ']';
		let out = '';
		let depth = 0;
		const newline = () => (indent ? '\n' + indent.repeat(depth) : '');
		tokens.forEach((t, i) => {
			if (isOpen(t)) {
				out += t;
				if (!isClose(tokens[i + 1])) {
					depth++;
					out += newline();
				}
			} else if (isClose(t)) {
				if (!isOpen(tokens[i - 1])) {
					depth--;
					out += newline();
				}
				out += t;
			} else if (t === ',') out += t + newline();
			else if (t === ':') out += indent ? ': ' : ':';
			else out += t;
		});
		return out;
	}

	/* Sequence */

	const isHeader = line => line[0] === '>';

	// Walks FASTA text. Header lines and blank lines pass through; each run of sequence lines
	// between them goes to fn(lines, named), where named says the run belongs to a FASTA record.
	function blocks(s, fn) {
		const end = s.endsWith('\n') ? '\n' : '';
		const out = [];
		let run = [];
		let named = false;
		const flush = () => {
			if (run.length) out.push(fn(run, named));
			run = [];
		};
		for (const line of (end ? s.slice(0, -1) : s).split('\n')) {
			if (isHeader(line) || !line.trim()) {
				flush();
				out.push(line);
				named = named || isHeader(line);
			} else run.push(line);
		}
		flush();
		return out.join('\n') + end;
	}

	const joined = lines => lines.join('').replace(/\s+/g, '');
	const wrap = (s, width) => (s.match(new RegExp(`.{1,${width}}`, 'g')) || []).join('\n');

	// A FASTA record is one sequence, so a result is laid out at the line width the record came in.
	const rewrap = (text, lines) => (lines.length > 1 ? wrap(text.replace(/\s+/g, ''), lines[0].length) : text);

	// Reversal without a header cannot know whether the lines are one wrapped sequence or a list
	// of separate ones, so it reverses the line order and each line. Read top to bottom that is
	// the reverse of the whole, and each line is still the reverse of one input line.
	const mirror = make => (lines, named) => {
		const each = make(joined(lines));
		const out = lines.map(each).reverse();
		return named ? rewrap(out.join(''), lines) : out.join('\n');
	};

	// Character-for-character edits keep the layout, so only header lines need protecting.
	const onBases = (s, fn) => mapLines(s, line => (isHeader(line) ? line : fn(line)));

	// IUPAC complements. S, W and N are their own complement and fall through unchanged.
	const COMPLEMENT = {};
	[...'ACGTURYKMBDHV'].forEach((base, i) => {
		const pair = 'TGCAAYRMKVHDB'[i];
		COMPLEMENT[base] = pair;
		COMPLEMENT[base.toLowerCase()] = pair.toLowerCase();
	});

	// Builds the complement function for a sequence. RNA in, RNA out: uracil present and no thymine.
	function complementFor(seq) {
		const rna = /u/i.test(seq) && !/t/i.test(seq);
		return text => {
			const out = text.replace(/[A-Za-z]/g, c => COMPLEMENT[c] || c);
			return rna ? out.replace(/T/g, 'U').replace(/t/g, 'u') : out;
		};
	}

	const reversed = text => Array.from(text).reverse().join('');

	// Standard genetic code, codons in TCAG order.
	const AMINO = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG';
	const READS = { A: 'A', C: 'C', G: 'G', T: 'T', U: 'T', R: 'AG', Y: 'CT', S: 'CG', W: 'AT', K: 'GT', M: 'AC', B: 'CGT', D: 'AGT', H: 'ACT', V: 'ACG', N: 'ACGT' };
	const residues = new Map();

	// An ambiguous codon still translates when every reading gives the same residue
	// (GCN is alanine); otherwise it is X.
	function residue(codon) {
		const [first, second, third] = [...codon].map(base => READS[base]);
		if (!first || !second || !third) return 'X';
		let amino = '';
		for (const a of first) for (const b of second) for (const c of third) {
			const one = AMINO['TCAG'.indexOf(a) * 16 + 'TCAG'.indexOf(b) * 4 + 'TCAG'.indexOf(c)];
			if (amino && one !== amino) return 'X';
			amino = one;
		}
		return amino;
	}

	function translate(seq) {
		seq = seq.replace(/[^A-Za-z]/g, '').toUpperCase();
		let protein = '';
		for (let i = 0; i + 3 <= seq.length; i += 3) {
			const codon = seq.slice(i, i + 3);
			if (!residues.has(codon)) residues.set(codon, residue(codon));
			protein += residues.get(codon);
		}
		return protein;
	}

	const ops = {
		sentence,
		lower: s => s.toLowerCase(),
		upper: s => s.toUpperCase(),
		capitalized,
		title,
		alternating,
		inverse,

		camel: naming('', (w, i) => (i ? cap(w.toLowerCase()) : w.toLowerCase())),
		pascal: naming('', w => cap(w.toLowerCase())),
		snake: naming('_', w => w.toLowerCase()),
		kebab: naming('-', w => w.toLowerCase()),
		constant: naming('_', w => w.toUpperCase()),
		'space-to-underscore': s => s.replace(/[ \u00A0]/g, '_'),
		'underscore-to-space': s => s.replace(/_/g, ' '),

		'rm-extra-spaces': s => mapLines(s, line => line.replace(/[^\S\n]+/g, ' ').trim()),
		'rm-whitespace': s => s.replace(/\s+/g, ''),
		'rm-breaks': s => onLines(s, lines => [lines.map(l => l.trim()).filter(Boolean).join(' ')]),
		'rm-numbers': s => s.replace(/\p{Nd}+/gu, ''),
		'rm-punctuation': s => s.replace(/[\p{P}\p{S}]+/gu, ''),
		'rm-upper': s => s.replace(/\p{Lu}+/gu, ''),
		'rm-lower': s => s.replace(/\p{Ll}+/gu, ''),
		'rm-accents': s => s.normalize('NFD').replace(/[\u0300-\u036F]+/g, '').normalize('NFC'),
		'rm-smart': s => PLAIN.reduce((text, [from, to]) => text.replace(from, to), s),
		'rm-nonascii': s => s.replace(/[^\x00-\x7F]+/g, ''),
		'rm-tags': s => s.replace(TAGS, ''),

		'sort-az': s => onLines(s, lines => lines.sort(collator.compare)),
		'sort-za': s => onLines(s, lines => lines.sort((a, b) => collator.compare(b, a))),
		'reverse-lines': s => onLines(s, lines => lines.reverse()),
		shuffle: s => onLines(s, shuffle),
		dedupe: s => onLines(s, lines => [...new Set(lines)]),
		'rm-empty': s => onLines(s, lines => lines.filter(l => l.trim())),
		trim: s => mapLines(s, line => line.trim()),
		join: s => onLines(s, lines => [lines.map(l => l.trim()).filter(Boolean).join(', ')]),
		split: s => onLines(s, lines => lines.flatMap(l => l.split(',')).map(l => l.trim()).filter(Boolean)),

		'url-encode': s => encodeURIComponent(s),
		'url-decode': urlDecode,
		'base64-encode': base64Encode,
		'base64-decode': base64Decode,
		'html-escape': s => s.replace(/[&<>"']/g, c => ENTITIES[c]),
		'html-unescape': htmlUnescape,
		'json-format': s => json(s, '  '),
		'json-minify': s => json(s, ''),

		'fasta-wrap': s => blocks(s, lines => wrap(joined(lines), 60)),
		'fasta-unwrap': s => blocks(s, joined),
		'seq-clean': s => blocks(s, lines => joined(lines).replace(/[^ACGTURYSWKMBDHVN]/gi, '').toUpperCase()),
		'dna-to-rna': s => onBases(s, line => line.replace(/T/g, 'U').replace(/t/g, 'u')),
		'rna-to-dna': s => onBases(s, line => line.replace(/U/g, 'T').replace(/u/g, 't')),
		'seq-reverse': s => blocks(s, mirror(() => reversed)),
		'seq-complement': s => onBases(s, complementFor(s.split('\n').filter(l => !isHeader(l)).join(''))),
		'seq-revcomp': s => blocks(s, mirror(seq => {
			const complement = complementFor(seq);
			return line => complement(reversed(line));
		})),
		'seq-translate': s => blocks(s, (lines, named) => {
			const protein = translate(joined(lines));
			return named ? rewrap(protein, lines) : protein;
		}),
	};

	/* Find and replace */

	const readEscapes = s => s.replace(/\\([nt\\])/g, (_, c) => ({ n: '\n', t: '\t', '\\': '\\' })[c]);

	// Plain mode matches the text literally. Both modes read \n and \t as line break and tab.
	function replaceAll(s, find, to, { regex = false, matchCase = false } = {}) {
		let pattern;
		try {
			pattern = new RegExp(regex ? find : readEscapes(find).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), matchCase ? 'gm' : 'gim');
		} catch {
			throw new Error('Not a valid pattern');
		}
		const count = (s.match(pattern) || []).length;
		const text = s.replace(pattern, regex ? readEscapes(to) : () => readEscapes(to));
		return { text, count };
	}

	/* Counts */

	// 1 = strong base (G C S), 2 = weak base (A T U W), 3 = any other IUPAC nucleotide code.
	const NUCLEOTIDE = new Uint8Array(128);
	for (const [codes, kind] of [['GCS', 1], ['ATUW', 2], ['NRYKMBDHV', 3]]) {
		for (const c of codes) NUCLEOTIDE[c.charCodeAt(0)] = NUCLEOTIDE[c.toLowerCase().charCodeAt(0)] = kind;
	}

	const isSpace = c =>
		c === 32 || (c >= 9 && c <= 13) || c === 160 || c === 0x1680 || (c >= 0x2000 && c <= 0x200a) ||
		c === 0x2028 || c === 0x2029 || c === 0x202f || c === 0x205f || c === 0x3000 || c === 0xfeff;

	// Characters that may sit between a full stop and the space after it without reopening the sentence.
	const isCloser = c => c === 34 || c === 39 || c === 41 || c === 93 || c === 0x2019 || c === 0x201d;

	// One pass over the text with no intermediate arrays, so it stays cheap on megabytes.
	// `seq` is set when the text reads as nucleotide sequence: FASTA headers aside, every letter
	// is an IUPAC code and at least nine in ten are plain bases. Without a header to vouch for it,
	// the text must also be long enough, in long enough runs, not to be a few short words.
	function count(s) {
		let words = 0, sentences = 0, breaks = 0, pairs = 0;
		let strong = 0, weak = 0, vague = 0, foreign = 0, headers = 0, runs = 0;
		let inWord = false, stopped = false, open = false, header = false, lineStart = true;

		for (let i = 0; i < s.length; i++) {
			const c = s.charCodeAt(i);
			if (c === 10) {
				breaks++;
				header = false;
			} else if (lineStart && c === 62) {
				header = true;
				headers++;
			}
			lineStart = c === 10;

			if (isSpace(c)) {
				if (stopped && open) {
					sentences++;
					open = false;
				}
				inWord = stopped = false;
				continue;
			}
			if (!inWord) {
				inWord = true;
				words++;
				if (!header) runs++;
			}
			if (c >= 0xd800 && c <= 0xdbff) pairs++;

			if (c === 46 || c === 33 || c === 63 || c === 0x2026) stopped = true;
			else if (c === 0x3002 || c === 0xff01 || c === 0xff1f) {
				// CJK full stops end a sentence without a following space.
				if (open) sentences++;
				open = stopped = false;
			} else if (!isCloser(c)) {
				stopped = false;
				open = true;
			}

			if (header) continue;
			if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) {
				const kind = NUCLEOTIDE[c];
				if (kind === 1) strong++;
				else if (kind === 2) weak++;
				else if (kind === 3) vague++;
				else foreign++;
			} else if (c > 127) foreign++;
		}
		if (open) sentences++;

		const bases = strong + weak + vague;
		const isSequence = !foreign && bases > 0 && strong + weak >= 0.9 * bases && (headers > 0 || (bases >= 10 && bases >= 6 * runs));
		return {
			chars: s.length - pairs,
			words,
			sentences,
			lines: s ? breaks + (s.endsWith('\n') ? 0 : 1) : 0,
			seq: isSequence ? { bases, gc: strong / (strong + weak), records: headers } : null,
		};
	}

	globalThis.TextMaster = { ops, count, replaceAll };
})();
