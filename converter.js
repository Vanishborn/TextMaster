(function () {
	const config = {
		selectors: {
			textarea: "#content",
			charCount: "#char_count",
			wordCount: "#word_count",
			sentenceCount: "#sent_count",
			lineCount: "#line_count",
			status: "#status",
			downloadBtn: "#download",
			clearBtn: "#clear"
		},
		operations: {
			// --- Section 1: Transformation ---
			sentence: { buttonId: "#sentence", fn: "sentence" },
			lower: { buttonId: "#lower", fn: "lower" },
			upper: { buttonId: "#upper", fn: "upper" },
			capitalized: { buttonId: "#capitalized", fn: "capitalized" },
			alternating: { buttonId: "#alternating", fn: "alternating" },
			title: { buttonId: "#title", fn: "title" },
			inverse: { buttonId: "#inverse", fn: "inverse" },
			underscores: { buttonId: "#underscores", fn: "underscores" },
			to_underscores: { buttonId: "#to_underscores", fn: "to_underscores" },

			// --- Section 2: Remove ---
			rm_space: { buttonId: "#rm_space", fn: "rm_space" },
			rm_numbers: { buttonId: "#rm_numbers", fn: "rm_numbers" },
			rm_upper: { buttonId: "#rm_upper", fn: "rm_upper" },
			rm_lower: { buttonId: "#rm_lower", fn: "rm_lower" },
			rm_punctuation: { buttonId: "#rm_punctuation", fn: "rm_punctuation" },
			rm_lines: { buttonId: "#rm_lines", fn: "rm_lines" },
			rm_nonascii: { buttonId: "#rm_nonascii", fn: "rm_nonascii" },
			rm_tags: { buttonId: "#rm_tags", fn: "rm_tags" },

			// --- Section 3: Bioinformatics ---
			fasta: { buttonId: "#fasta", fn: "fasta" },
			bio_clean: { buttonId: "#bio_clean", fn: "bio_clean" },
			bio_transcribe: { buttonId: "#bio_transcribe", fn: "bio_transcribe" },
			bio_revcomp: { buttonId: "#bio_revcomp", fn: "bio_revcomp" },
			bio_translate: { buttonId: "#bio_translate", fn: "bio_translate" }
		}
	};

	// --- GENETIC CODON TABLE ---
	const CODON_MAP = {
		'ATA': 'I', 'ATC': 'I', 'ATT': 'I', 'ATG': 'M',
		'ACA': 'T', 'ACC': 'T', 'ACG': 'T', 'ACT': 'T',
		'AAC': 'N', 'AAT': 'N', 'AAA': 'K', 'AAG': 'K',
		'AGC': 'S', 'AGT': 'S', 'AGA': 'R', 'AGG': 'R',
		'CTA': 'L', 'CTC': 'L', 'CTG': 'L', 'CTT': 'L',
		'CCA': 'P', 'CCC': 'P', 'CCG': 'P', 'CCT': 'P',
		'CAC': 'H', 'CAT': 'H', 'CAA': 'Q', 'CAG': 'Q',
		'CGA': 'R', 'CGC': 'R', 'CGG': 'R', 'CGT': 'R',
		'GTA': 'V', 'GTC': 'V', 'GTG': 'V', 'GTT': 'V',
		'GCA': 'A', 'GCC': 'A', 'GCG': 'A', 'GCT': 'A',
		'GAC': 'D', 'GAT': 'D', 'GAA': 'E', 'GAG': 'E',
		'GGA': 'G', 'GGC': 'G', 'GGG': 'G', 'GGT': 'G',
		'TCA': 'S', 'TCC': 'S', 'TCG': 'S', 'TCT': 'S',
		'TTC': 'F', 'TTT': 'F', 'TTA': 'L', 'TTG': 'L',
		'TAC': 'Y', 'TAT': 'Y', 'TAA': '*', 'TAG': '*',
		'TGC': 'C', 'TGT': 'C', 'TGA': '*', 'TGG': 'W',
	};

	const textarea = document.querySelector(config.selectors.textarea);
	const charCountEl = document.querySelector(config.selectors.charCount);
	const wordCountEl = document.querySelector(config.selectors.wordCount);
	const sentCountEl = document.querySelector(config.selectors.sentenceCount);
	const lineCountEl = document.querySelector(config.selectors.lineCount);
	const statusEl = document.querySelector(config.selectors.status);
	const btnDownload = document.querySelector(config.selectors.downloadBtn);
	const btnClear = document.querySelector(config.selectors.clearBtn);

	let statusTimeout = null;

	function setStatus(message, type = "ok") {
		if (!statusEl) return;
		clearTimeout(statusTimeout);

		if (!message) {
			statusEl.innerHTML = "";
			return;
		}

		const typeClass = type === "err" ? "err" : "ok";
		statusEl.innerHTML = `
			<div class="status-popup ${typeClass}">
				<span class="status-dot"></span>
				<span>${message}</span>
			</div>
		`;

		statusTimeout = setTimeout(() => {
			statusEl.innerHTML = "";
		}, 2500);
	}

	function updateCounts() {
		const text = textarea.value;
		const cleanText = text.trim();

		charCountEl.textContent = text.length;
		wordCountEl.textContent = cleanText ? cleanText.split(/\s+/).length : 0;
		sentCountEl.textContent = text.split(/[.!?]+/).filter(s => s.trim()).length;
		lineCountEl.textContent = cleanText ? cleanText.split(/\n/).length : 0;
	}

	function guardEmpty() {
		if (!textarea.value.trim()) {
			setStatus("No text to process", "err");
			return true;
		}
		return false;
	}

	async function copyToClipboard(text) {
		if (navigator.clipboard && navigator.clipboard.writeText) {
			try {
				await navigator.clipboard.writeText(text);
				return true;
			} catch (err) { console.error(err); }
		}
		// Fallback
		const temp = document.createElement("textarea");
		temp.value = text;
		temp.style.position = "fixed";
		temp.style.left = "0"; temp.style.top = "0"; temp.style.opacity = "0";
		document.body.appendChild(temp);
		temp.focus();
		temp.select();
		try {
			document.execCommand("copy");
			document.body.removeChild(temp);
			return true;
		} catch (e) {
			document.body.removeChild(temp);
			return false;
		}
	}

	const transforms = {
		// --- TRANSFORMATION ---
		sentence(text) {
			return text.toLowerCase().replace(/(^\s*[a-zA-Z]|[.!?]\s+[a-zA-Z])/g, match => match.toUpperCase());
		},
		lower(text) { return text.toLowerCase(); },
		upper(text) { return text.toUpperCase(); },
		capitalized(text) { return text.toLowerCase().replace(/\b\w/g, char => char.toUpperCase()); },
		alternating(text) {
			let makeLower = true;
			return text.split('').map(ch => {
				if (/[a-zA-Z]/.test(ch)) {
					const out = makeLower ? ch.toLowerCase() : ch.toUpperCase();
					makeLower = !makeLower;
					return out;
				}
				return ch;
			}).join('');
		},
		title(text) {
			const smallWords = /\b(a|an|and|as|at|but|by|for|from|in|of|on|or|the|to|with)\b/i;
			return text.toLowerCase().replace(/\b\w+\b/g, (word, index) => {
				if (index === 0 || !smallWords.test(word)) {
					return word.charAt(0).toUpperCase() + word.slice(1);
				}
				return word;
			});
		},
		inverse(text) {
			return text.split('').map(ch => ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()).join('');
		},
		underscores(text) { return text.replace(/_/g, " "); },
		to_underscores(text) { return text.replace(/[ \u00A0]/g, "_"); },

		// --- REMOVE ---
		rm_space(text) { return text.replace(/\s/g, ""); },
		rm_numbers(text) { return text.replace(/[0-9]/g, ""); },
		rm_upper(text) { return text.replace(/[A-Z]/g, ""); },
		rm_lower(text) { return text.replace(/[a-z]/g, ""); },
		rm_punctuation(text) { return text.replace(/[,.?!$]/g, ""); },
		rm_lines(text) { return text.replace(/^\s*[\r\n]/gm, ""); }, // Removes empty lines
		rm_nonascii(text) { return text.replace(/[^\x00-\x7F]/g, ""); },
		rm_tags(text) { return text.replace(/<\/?[^>]+(>|$)/g, ""); }, // Removes HTML tags

		// --- BIOINFORMATICS ---
		fasta(text) {
			const oneLine = text.replace(/\s+/g, "");
			return (oneLine.match(/.{1,60}/g) || []).join('\n');
		},
		bio_clean(text) {
			// Keep only A, T, C, G, U, N (case insensitive)
			return text.replace(/[^ATCGUNatcgun]/g, "").toUpperCase();
		},
		bio_transcribe(text) {
			// DNA to RNA (T -> U)
			return text.toUpperCase().replace(/T/g, "U");
		},
		bio_revcomp(text) {
			// Reverse Complement
			const complementMap = { 'A': 'T', 'T': 'A', 'U': 'A', 'C': 'G', 'G': 'C', 'N': 'N' };
			return text
				.toUpperCase()
				.split('')
				.reverse()
				.map(ch => complementMap[ch] || ch)
				.join('');
		},
		bio_translate(text) {
			let seq = text.replace(/[^ATCGU]/gi, "").toUpperCase();
			seq = seq.replace(/U/g, "T");

			let protein = "";
			for (let i = 0; i < seq.length; i += 3) {
				const codon = seq.substr(i, 3);
				if (codon.length === 3) {
					protein += CODON_MAP[codon] || "?";
				}
			}
			return protein;
		}
	};

	async function applyTransform(transformKey) {
		if (guardEmpty()) return;
		const transformFn = transforms[transformKey];
		if (!transformFn) return;

		const original = textarea.value.trim();

		const transformed = transformFn(original);
		textarea.value = transformed;
		updateCounts();

		const success = await copyToClipboard(transformed);
		if (success) {
			setStatus("Copied to clipboard!");
		} else {
			setStatus("Copy failed", "err");
		}
	}

	function handleDownload() {
		if (guardEmpty()) return;
		const text = textarea.value;
		const filename = "converted-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-") + ".txt";
		const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = filename;
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		URL.revokeObjectURL(url);
		setStatus("Downloaded file");
	}

	function handleClear() {
		if (!textarea.value) return;
		textarea.value = "";
		updateCounts();
		setStatus("Cleared");
	}

	function handlePaste(e) {
		e.preventDefault();
		let pasted = (e.clipboardData || window.clipboardData).getData('text');
		if (pasted) pasted = pasted.trim();

		if (document.queryCommandSupported('insertText')) {
			document.execCommand('insertText', false, pasted);
		} else {
			const start = textarea.selectionStart;
			const end = textarea.selectionEnd;
			const text = textarea.value;
			textarea.value = text.substring(0, start) + pasted + text.substring(end);
			textarea.selectionStart = textarea.selectionEnd = start + pasted.length;
		}
		updateCounts();
	}

	function init() {
		if (!textarea) return;
		textarea.addEventListener("input", updateCounts);
		textarea.addEventListener("paste", handlePaste);

		Object.values(config.operations).forEach(op => {
			const btn = document.querySelector(op.buttonId);
			if (btn) btn.addEventListener("click", () => applyTransform(op.fn));
		});

		if (btnDownload) btnDownload.addEventListener("click", handleDownload);
		if (btnClear) btnClear.addEventListener("click", handleClear);
	}

	init();
})();