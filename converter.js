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
            sentence: { buttonId: "#sentence", fn: "sentence" },
            lower: { buttonId: "#lower", fn: "lower" },
            upper: { buttonId: "#upper", fn: "upper" },
            capitalized: { buttonId: "#capitalized", fn: "capitalized" },
            alternating: { buttonId: "#alternating", fn: "alternating" },
            title: { buttonId: "#title", fn: "title" },
            inverse: { buttonId: "#inverse", fn: "inverse" },
            underscores: { buttonId: "#underscores", fn: "underscores" },
            to_underscores: { buttonId: "#to_underscores", fn: "to_underscores" }
        }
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
        to_underscores(text) { return text.replace(/[ \u00A0]/g, "_"); }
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

        if (pasted) {
            pasted = pasted.trim();
        }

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