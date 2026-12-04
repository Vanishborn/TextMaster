// Run with: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../ops.js';

const { ops, count, replaceAll } = globalThis.TextMaster;

const is = (op, input, expected) => assert.equal(ops[op](input), expected, `${op}(${JSON.stringify(input)})`);

test('sentence case', () => {
	is('sentence', 'hello world. this is a test! is it? yes.', 'Hello world. This is a test! Is it? Yes.');
	is('sentence', 'HELLO WORLD. THIS IS DNA.', 'Hello world. This is dna.');
	is('sentence', 'the DNA was extracted. THEN we ran mRNA-seq on an iPhone.', 'The DNA was extracted. THEN we ran mRNA-seq on an iPhone.');
	is('sentence', "i think i'm right, and i know it", "I think I'm right, and I know it");
	is('sentence', 'first item\nsecond item', 'First item\nSecond item');
	is('sentence', 'pi is 3.14 exactly. ok', 'Pi is 3.14 exactly. Ok');
	is('sentence', 'élan vital. être ou ne pas être.', 'Élan vital. Être ou ne pas être.');
	is('sentence', 'he said "stop." then left', 'He said "stop." Then left');
	const wrapped = 'this line is long enough to be read as hard wrapped prose and it has no end\nso the next line continues the same sentence. but this starts one.';
	is('sentence', wrapped, 'This line is long enough to be read as hard wrapped prose and it has no end\nso the next line continues the same sentence. But this starts one.');
});

test('capitalized and title case', () => {
	is('capitalized', "don't stop the rock'n'roll", "Don't Stop The Rock'n'roll");
	is('capitalized', 'élan vital', 'Élan Vital');
	is('capitalized', 'the DNA sample', 'The DNA Sample');
	is('capitalized', 'HELLO WORLD', 'Hello World');
	is('title', 'the quick brown fox jumps over the lazy dog', 'The Quick Brown Fox Jumps Over the Lazy Dog');
	is('title', "it's a don't test of title case", "It's a Don't Test of Title Case");
	is('title', 'of mice and men', 'Of Mice and Men');
	is('title', 'what is it for', 'What Is It For');
	is('title', 'DNA repair: an overview of the field', 'DNA Repair: An Overview of the Field');
	is('title', 'a tale\nthe end', 'A Tale\nThe End');
	is('title', 'state-of-the-art methods', 'State-of-the-Art Methods');
});

test('simple case changes', () => {
	is('lower', 'Hello WORLD', 'hello world');
	is('upper', 'Hello world', 'HELLO WORLD');
	is('alternating', 'alternating', 'aLtErNaTiNg');
	is('alternating', 'hello world', 'hElLo WoRlD');
	is('inverse', 'InVeRsE', 'iNvErSe');
	is('inverse', 'Hello World 123', 'hELLO wORLD 123');
});

test('naming styles', () => {
	is('snake', 'Hello World', 'hello_world');
	is('snake', 'helloWorld', 'hello_world');
	is('snake', 'XMLHttpRequest', 'xml_http_request');
	is('snake', 'getHTTPResponse', 'get_http_response');
	is('snake', 'foo-bar_baz qux', 'foo_bar_baz_qux');
	is('snake', 'TP53BP1 binding', 'tp53bp1_binding');
	is('snake', 'IL6R', 'il6r');
	is('snake', 'sample1Name', 'sample1_name');
	is('snake', "don't stop", 'dont_stop');
	is('snake', 'One Two\n\nThree Four', 'one_two\n\nthree_four');
	is('camel', 'hello world example', 'helloWorldExample');
	is('pascal', 'hello world example', 'HelloWorldExample');
	is('kebab', 'Hello World Example', 'hello-world-example');
	is('constant', 'hello world example', 'HELLO_WORLD_EXAMPLE');
	is('space-to-underscore', 'a b\u00A0c', 'a_b_c');
	is('underscore-to-space', 'a_b_c', 'a b c');
});

test('remove', () => {
	is('rm-extra-spaces', '  a   b \t c  \n  d  ', 'a b c\nd');
	is('rm-whitespace', ' a b\n c\t', 'abc');
	is('rm-breaks', 'a\n b \n\nc\n', 'a b c\n');
	is('rm-numbers', 'a1b22c', 'abc');
	is('rm-punctuation', 'Hello, world! $5 + 5 = 10?', 'Hello world 5  5  10');
	is('rm-upper', 'Hello World', 'ello orld');
	is('rm-lower', 'Hello World', 'H W');
	is('rm-accents', 'naïve café Ångström', 'naive cafe Angstrom');
	is('rm-accents', '한글', '한글');
	is('rm-smart', '\u201CHi\u201D \u2014 it\u2019s 5\u2032\u2026 ok', '"Hi" -- it\'s 5\'... ok');
	is('rm-smart', 'a\u00A0b\u200Bc\u2013d', 'a bc-d');
	is('rm-nonascii', 'naïve café', 'nave caf');
	is('rm-tags', '<p>Hello <b>world</b></p>', 'Hello world');
	is('rm-tags', 'a < b and c > d', 'a < b and c > d');
	is('rm-tags', '<!-- c -->x<script>alert(1)</script>y<style>p{}</style>z', 'xyz');
	is('rm-tags', '<a href="x>y">link</a><br/>', 'link');
});

test('lines', () => {
	is('sort-az', 'b\nA\nc\n', 'A\nb\nc\n');
	is('sort-az', 'file10\nfile2\nfile1', 'file1\nfile2\nfile10');
	is('sort-za', 'file10\nfile2\nfile1', 'file10\nfile2\nfile1');
	is('reverse-lines', 'a\nb\nc', 'c\nb\na');
	is('reverse-lines', 'a\nb\n', 'b\na\n');
	is('dedupe', 'a\nb\na\nc\nb', 'a\nb\nc');
	is('rm-empty', 'a\n\n  \nb\n', 'a\nb\n');
	is('trim', '  a  \n\tb\t', 'a\nb');
	is('join', 'a\n b \n\nc', 'a, b, c');
	is('split', 'a, b,c\nd', 'a\nb\nc\nd');
	const shuffled = ops.shuffle('1\n2\n3\n4\n5\n6\n7\n8\n');
	assert.equal(shuffled.split('\n').sort().join(), ',1,2,3,4,5,6,7,8');
	assert.ok(shuffled.endsWith('\n'));
});

test('encode', () => {
	is('url-encode', 'a b&c=d/é', 'a%20b%26c%3Dd%2F%C3%A9');
	is('url-decode', 'a%20b%26c%3Dd%2F%C3%A9', 'a b&c=d/é');
	assert.throws(() => ops['url-decode']('%E0%A4%A'), /Not valid URL encoding/);
	is('base64-encode', 'hello', 'aGVsbG8=');
	is('base64-decode', 'aGVsbG8=', 'hello');
	is('base64-decode', 'aGVs\nbG8', 'hello');
	is('base64-decode', ops['base64-encode']('héllo 👋 wörld'), 'héllo 👋 wörld');
	is('base64-decode', 'Pj4-Pz8_', '>>>???');
	assert.throws(() => ops['base64-decode']('not base64!'), /Not valid Base64/);
	assert.throws(() => ops['base64-decode']('/9j/4AAQ'), /binary data/);
	const big = 'x'.repeat(200000);
	is('base64-decode', ops['base64-encode'](big), big);
	is('html-escape', `<a href="x">Tom & Jerry's</a>`, '&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;');
});

test('json keeps numbers, key order and escapes exactly', () => {
	const src = '{"b":[1,2,{}],"2":{},"1":12345678901234567890,"s":"x\\u00e9 { } [ ] , : \\" end","e":[]}';
	const pretty = ops['json-format'](src);
	assert.equal(pretty, [
		'{',
		'  "b": [',
		'    1,',
		'    2,',
		'    {}',
		'  ],',
		'  "2": {},',
		'  "1": 12345678901234567890,',
		'  "s": "x\\u00e9 { } [ ] , : \\" end",',
		'  "e": []',
		'}',
	].join('\n'));
	is('json-minify', pretty, src);
	is('json-format', ' 42 ', '42');
	assert.throws(() => ops['json-format']('{"a":1,}'), /Not valid JSON/);
});

// The table the previous version shipped, kept as an independent reference for the compact one.
const CODONS = {
	ATA: 'I', ATC: 'I', ATT: 'I', ATG: 'M', ACA: 'T', ACC: 'T', ACG: 'T', ACT: 'T',
	AAC: 'N', AAT: 'N', AAA: 'K', AAG: 'K', AGC: 'S', AGT: 'S', AGA: 'R', AGG: 'R',
	CTA: 'L', CTC: 'L', CTG: 'L', CTT: 'L', CCA: 'P', CCC: 'P', CCG: 'P', CCT: 'P',
	CAC: 'H', CAT: 'H', CAA: 'Q', CAG: 'Q', CGA: 'R', CGC: 'R', CGG: 'R', CGT: 'R',
	GTA: 'V', GTC: 'V', GTG: 'V', GTT: 'V', GCA: 'A', GCC: 'A', GCG: 'A', GCT: 'A',
	GAC: 'D', GAT: 'D', GAA: 'E', GAG: 'E', GGA: 'G', GGC: 'G', GGG: 'G', GGT: 'G',
	TCA: 'S', TCC: 'S', TCG: 'S', TCT: 'S', TTC: 'F', TTT: 'F', TTA: 'L', TTG: 'L',
	TAC: 'Y', TAT: 'Y', TAA: '*', TAG: '*', TGC: 'C', TGT: 'C', TGA: '*', TGG: 'W',
};

test('translate', () => {
	assert.equal(Object.keys(CODONS).length, 64);
	for (const [codon, amino] of Object.entries(CODONS)) is('seq-translate', codon, amino);
	is('seq-translate', 'ATGGCCATTGTAATGGGCCGCTGAAAGGGTGCCCGATAG', 'MAIVMGR*KGAR*');
	is('seq-translate', 'augGCC', 'MA');
	is('seq-translate', 'ATGGC', 'M');
	// An ambiguous base keeps its place in the frame instead of being dropped.
	is('seq-translate', 'ATGNNNTAA', 'MX*');
	is('seq-translate', 'GCNAARAAYTTR', 'AKNL');
	is('seq-translate', '>s1 ATG in the name\nATGGCC\n', '>s1 ATG in the name\nMA\n');
	is('seq-translate', '>s1\nATGGCC\nATTGTA\nATG\n', '>s1\nMAIVM\n');
	is('seq-translate', 'ATG GCC\n   ATT', 'MAI');
});

test('reverse and complement', () => {
	is('seq-revcomp', 'ATGC', 'GCAT');
	is('seq-revcomp', 'AAGCTTN', 'NAAGCTT');
	is('seq-revcomp', 'ATGCRYKMBDHVSWN', 'NWSBDHVKMRYGCAT');
	is('seq-revcomp', 'atgC', 'Gcat');
	is('seq-revcomp', 'AUGC', 'GCAU');
	is('seq-revcomp', 'AAGG\nCCUU', 'AAGG\nCCUU');
	// Separate oligos on separate lines: each line is still the reverse complement of one input line.
	is('seq-revcomp', 'AAAACCCC\nGGGTT', 'AACCC\nGGGGTTTT');
	// A FASTA record is one sequence: the header stays put and the line width is kept.
	is('seq-revcomp', '>r1 keep ACGT\nAAAACC\nCCGGGG\nTT\n', '>r1 keep ACGT\nAACCCC\nGGGGTT\nTT\n');
	is('seq-revcomp', '>a\nAAGG\n\n>b\nTTTC', '>a\nCCTT\n\n>b\nGAAA');
	const seq = 'ACGTNRYacgtnryKMBDHVSW';
	is('seq-revcomp', ops['seq-revcomp'](seq), seq);
	is('seq-complement', 'ATGC ATGC\nAA', 'TACG TACG\nTT');
	is('seq-complement', '>seq ATGC\nATGC', '>seq ATGC\nTACG');
	is('seq-complement', 'AUGC\nAAGG', 'UACG\nUUCC');
	is('seq-reverse', 'ATGC', 'CGTA');
	is('seq-reverse', '>h\nAACC\nGG', '>h\nGGCC\nAA');
	is('dna-to-rna', '>seq T\nATGCt', '>seq T\nAUGCu');
	is('rna-to-dna', '>seq U\nAUGCu', '>seq U\nATGCt');
});

test('fasta layout', () => {
	const seq = 'ACGT'.repeat(35);
	is('fasta-wrap', seq, `${seq.slice(0, 60)}\n${seq.slice(60, 120)}\n${seq.slice(120)}`);
	is('fasta-wrap', `>one\n${seq}\n>two\nAC\nGT\n`, `>one\n${seq.slice(0, 60)}\n${seq.slice(60, 120)}\n${seq.slice(120)}\n>two\nACGT\n`);
	is('fasta-unwrap', ops['fasta-wrap'](`>one\n${seq}`), `>one\n${seq}`);
	is('seq-clean', '1 atgc ttga\n61 nnry-x*', 'ATGCTTGANNRY');
	is('seq-clean', '>gene X 1\n1 atgc\n', '>gene X 1\nATGC\n');
});

test('count', () => {
	assert.deepEqual(count(''), { chars: 0, words: 0, sentences: 0, lines: 0, seq: null });
	assert.deepEqual(count('Hello world. How are you?\nFine.'), { chars: 31, words: 6, sentences: 3, lines: 2, seq: null });
	assert.equal(count('a\nb\n').lines, 2);
	assert.equal(count('\n').lines, 1);
	assert.equal(count('3.14 is pi.').sentences, 1);
	assert.equal(count('no full stop').sentences, 1);
	assert.equal(count('👍 ok').chars, 4);
	assert.equal(count('你好。再见！').sentences, 2);

	assert.deepEqual(count('ATGGCCATTGTAATGGGCCGC').seq, { bases: 21, gc: 12 / 21, records: 0 });
	assert.deepEqual(count('>seq1 Homo sapiens\nATGGCCATTG\nTAATGGGCCGC\n>seq2\nGGGGCCCCNN\n').seq, { bases: 31, gc: 20 / 29, records: 2 });
	assert.equal(count('        1 gatcctccat atacaacggt atctccacct caggtttaga').seq.bases, 40);
	assert.equal(count("Cat can't act. Tag a nut!").seq, null);
	assert.equal(count('The quick brown fox').seq, null);
	assert.equal(count('ACGT').seq, null);
	assert.deepEqual(count('>primer\nACGT').seq, { bases: 4, gc: 0.5, records: 1 });
	assert.equal(count('> a quoted line\nand a reply').seq, null);
});

test('find and replace', () => {
	assert.deepEqual(replaceAll('a.b.c', '.', '-'), { text: 'a-b-c', count: 2 });
	assert.deepEqual(replaceAll('Foo foo FOO', 'foo', 'x'), { text: 'x x x', count: 3 });
	assert.deepEqual(replaceAll('Foo foo FOO', 'foo', 'x', { matchCase: true }), { text: 'Foo x FOO', count: 1 });
	assert.deepEqual(replaceAll('a, b, c', ', ', '\\n'), { text: 'a\nb\nc', count: 2 });
	assert.deepEqual(replaceAll('a\tb', '\\t', ','), { text: 'a,b', count: 1 });
	assert.deepEqual(replaceAll('cost', 'cost', '$&$1'), { text: '$&$1', count: 1 });
	assert.deepEqual(replaceAll('john smith', '(\\w+) (\\w+)', '$2 $1', { regex: true }), { text: 'smith john', count: 1 });
	assert.deepEqual(replaceAll('a\nb', '^', '> ', { regex: true }), { text: '> a\n> b', count: 2 });
	assert.deepEqual(replaceAll('abc', 'x', 'y'), { text: 'abc', count: 0 });
	assert.throws(() => replaceAll('abc', '(', 'y', { regex: true }), /Not a valid pattern/);
});

test('every operation returns a string and leaves empty text empty', () => {
	for (const [name, op] of Object.entries(ops)) {
		if (name === 'html-unescape') continue; // needs the browser's parser; covered by the browser tests
		if (name.startsWith('json')) continue; // empty text is not JSON
		assert.equal(op(''), '', name);
	}
});
