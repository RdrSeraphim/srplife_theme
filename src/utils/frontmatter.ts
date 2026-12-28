import * as toml from 'smol-toml';
import yaml from 'js-yaml';

export interface RawDates {
	date?: string;
	lastmod?: string;
}

export interface ParsedFrontmatter {
	data: Record<string, unknown>;
	body: string;
	rawDates: RawDates;
}

function extractRawDates(fmText: string): RawDates {
	const rawDates: RawDates = {};
	const matchDate = (key: 'date' | 'lastmod') => {
		const re = new RegExp(`^${key}\\s*[:=]\\s*['"]?(\\d{4}-\\d{2}-\\d{2}[^'"\\r\\n#]*)`, 'm');
		const m = fmText.match(re);
		if (m) {
			rawDates[key] = m[1].trim();
		}
	};
	matchDate('date');
	matchDate('lastmod');
	return rawDates;
}

export function parseFrontmatter(raw: string): ParsedFrontmatter {
	const normalized = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');

	// TOML frontmatter: +++ ... +++
	if (normalized.startsWith('+++\n') || normalized.startsWith('+++ ')) {
		const closeIdx = normalized.indexOf('\n+++', 3);
		if (closeIdx !== -1) {
			const fmText = normalized.slice(4, closeIdx);
			const afterClose = normalized.slice(closeIdx + 4);
			const body = afterClose.replace(/^\n/, '');
			const parsed = toml.parse(fmText) as Record<string, unknown>;
			return { data: parsed ?? {}, body, rawDates: extractRawDates(fmText) };
		}
	}

	// YAML frontmatter: --- ... ---
	if (normalized.startsWith('---\n')) {
		const closeIdx = normalized.indexOf('\n---', 3);
		if (closeIdx !== -1) {
			const fmText = normalized.slice(4, closeIdx);
			const afterClose = normalized.slice(closeIdx + 4);
			const body = afterClose.replace(/^\n/, '');
			const parsed = yaml.load(fmText);
			return {
				data: (parsed && typeof parsed === 'object' ? parsed : {}) as Record<string, unknown>,
				body,
				rawDates: extractRawDates(fmText),
			};
		}
	}

	return { data: {}, body: normalized, rawDates: {} };
}

export function stripMarkdownForSummary(markdown: string, maxWords = 70): string {
	let text = markdown;
	// Remove directives (:::callout ... :::, ::yt[...]{...}, :abbv[...]{...})
	text = text.replace(/^:::+[^\n]*$/gm, '');
	text = text.replace(/::[a-zA-Z0-9_-]+\[([^\]]*)\]\{[^}]*\}/g, '');
	text = text.replace(/:[a-zA-Z0-9_-]+\[([^\]]*)\]\{[^}]*\}/g, '$1');
	// Wikilinks [[slug|label]] or [[slug]]
	text = text.replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, '$1');
	text = text.replace(/\[\[([^\]]+)\]\]/g, '$1');
	// Images ![alt](url)
	text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, '');
	// Links [text](url) -> text
	text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
	// Fenced code blocks
	text = text.replace(/```[\s\S]*?```/g, '');
	// Footnote definitions and refs
	text = text.replace(/^\[\^[^\]]+\]:.*$/gm, '');
	text = text.replace(/\[\^[^\]]+\]/g, '');
	// Inline HTML tags
	text = text.replace(/<[^>]+>/g, '');
	// Markdown punctuation
	text = text.replace(/^#{1,6}\s+/gm, '');
	text = text.replace(/^>\s?/gm, '');
	text = text.replace(/[*_`~]/g, '');
	// Collapse whitespace
	text = text.replace(/\s+/g, ' ').trim();

	const words = text.split(' ').filter(Boolean);
	if (words.length <= maxWords) return text;
	return words.slice(0, maxWords).join(' ') + '…';
}
