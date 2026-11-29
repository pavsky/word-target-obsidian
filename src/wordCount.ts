// Counts words roughly the way Obsidian's built-in word count does:
// runs of letters/digits (with inner apostrophes and hyphens) count as one word,
// and each CJK character counts as one word.

const CJK = /[぀-ヿ㐀-䶿一-鿿豈-﫿가-힯]/g;
const WORD = /[\p{L}\p{N}_]+(?:['’\-][\p{L}\p{N}_]+)*/gu;

export function stripFrontmatter(text: string): string {
	if (!text.startsWith("---")) return text;
	const match = text.match(/^---\r?\n[\s\S]*?\r?\n(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/);
	return match ? text.slice(match[0].length) : text;
}

export function countWords(text: string): number {
	const body = stripFrontmatter(text);
	const cjk = body.match(CJK)?.length ?? 0;
	const rest = body.replace(CJK, " ");
	const words = rest.match(WORD)?.length ?? 0;
	return cjk + words;
}
