import { execFileSync } from 'node:child_process';
import { siteRoot } from 'virtual:srplife/config';
import type { CollectionEntry } from 'astro:content';

export type PostEntry = CollectionEntry<'posts'>;
export type WikiEntry = CollectionEntry<'wiki'>;
export type PageEntry = CollectionEntry<'pages'>;
export type AnyEntry = PostEntry | WikiEntry | PageEntry;

export function urlize(value: string): string {
	return value
		.toLowerCase()
		.replace(/&/g, 'and')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

const MONTH_NAMES = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December',
];

function parseRawCalendarDate(raw?: string): { year: string; month: string; day: string } | undefined {
	if (!raw) return undefined;
	const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
	if (!m) return undefined;
	return { year: m[1], month: m[2], day: m[3] };
}

export function formatDisplayDate(date: Date, raw?: string): string {
	const parts = parseRawCalendarDate(raw);
	if (parts) {
		const monthName = MONTH_NAMES[Number(parts.month) - 1];
		if (monthName) {
			return `${Number(parts.day)} ${monthName} ${parts.year}`;
		}
	}
	const day = date.getUTCDate();
	const month = date.toLocaleString('en-US', { month: 'long', timeZone: 'UTC' });
	const year = date.getUTCFullYear();
	return `${day} ${month} ${year}`;
}

export function formatIsoDate(date: Date, raw?: string): string {
	const parts = parseRawCalendarDate(raw);
	if (parts) {
		return `${parts.year}-${parts.month}-${parts.day}`;
	}
	return date.toISOString().slice(0, 10);
}

export function formatIsoDateTime(date: Date, raw?: string): string {
	if (raw && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(raw)) {
		return raw;
	}
	return date.toISOString();
}

export function formatRssDate(date: Date): string {
	return date.toUTCString().replace('GMT', '+0000');
}

export function escapeHtml(str: string): string {
	return str
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

export function filterPublished<T extends AnyEntry>(entries: T[]): T[] {
	if (import.meta.env.DEV) return entries;
	return entries.filter((entry) => !entry.data.draft);
}

function draftPriority(a: AnyEntry, b: AnyEntry): number {
	return Number(b.data.draft) - Number(a.data.draft);
}

export function sortByDateDesc<T extends AnyEntry>(entries: T[]): T[] {
	return [...entries].sort(
		(a, b) =>
			draftPriority(a, b) ||
			b.data.date.getTime() - a.data.date.getTime() ||
			a.data.title.localeCompare(b.data.title),
	);
}

export function sortByDateAsc<T extends AnyEntry>(entries: T[]): T[] {
	return [...entries].sort((a, b) => a.data.date.getTime() - b.data.date.getTime());
}

export function sortByTitleAsc<T extends AnyEntry>(entries: T[]): T[] {
	return [...entries].sort(
		(a, b) => draftPriority(a, b) || a.data.title.localeCompare(b.data.title),
	);
}

export interface SiteGitInfo {
	commitDate: string;
	hash: string;
	abbreviatedHash: string;
}

let cachedSiteGit: SiteGitInfo | null | undefined;

export function getSiteGitInfo(): SiteGitInfo | undefined {
	if (cachedSiteGit !== undefined) return cachedSiteGit ?? undefined;
	try {
		const out = execFileSync('git', ['log', '-1', '--format=%cI|%H|%h'], {
			cwd: siteRoot,
			encoding: 'utf8',
			stdio: ['ignore', 'pipe', 'ignore'],
		}).trim();
		if (!out) {
			cachedSiteGit = null;
			return undefined;
		}
		const [commitDate, hash, abbreviatedHash] = out.split('|');
		if (!commitDate || !hash || !abbreviatedHash) {
			cachedSiteGit = null;
			return undefined;
		}
		cachedSiteGit = { commitDate: commitDate.slice(0, 10), hash, abbreviatedHash };
		return cachedSiteGit;
	} catch {
		cachedSiteGit = null;
		return undefined;
	}
}

export function renderInlineMarkup(input: string, wikiEntries: WikiEntry[]): string {
	const wikiMap = new Map(wikiEntries.map((e) => [e.data.slug, e]));
	let html = escapeHtml(input);

	// Support [[slug|label]] and [[slug]]
	html = html.replace(/\[\[([^\]|]+?)(?:\|([^\]]+?))?\]\]/g, (_match, rawSlug, rawLabel) => {
		const slug = String(rawSlug).trim();
		const entry = wikiMap.get(slug);
		if (!entry) return rawLabel ? String(rawLabel) : slug;
		const label = rawLabel ? String(rawLabel) : escapeHtml(entry.data.title);
		const summary = escapeHtml(entry.data.rawSummary || entry.data.summary);
		return `<span class="wiki-ref" tabindex="0">${label}<span class="wiki-ref-tooltip"><span class="wiki-ref-summary">${summary}</span> <a class="wiki-ref-more post-src-link" href="/wiki/${slug}/">[read more]</a></span></span>`;
	});

	// Support :abbv[text]{desc="..."}
	html = html.replace(
		/:abbv\[([^\]]+)\]\{desc=(?:&quot;([^&]*)&quot;|&#39;([^&]*)&#39;)\}/g,
		(_m, text, d1, d2) => {
			const desc = d1 ?? d2 ?? '';
			return `<span class="wiki-ref" tabindex="0">${text}<span class="wiki-ref-tooltip"><span class="wiki-ref-summary">${desc}</span></span></span>`;
		},
	);

	// Support Hugo legacy {{< wikiref "slug" >}}label{{< /wikiref >}} in bio gracefully
	html = html.replace(
		/\{\{&lt;\s*wikiref\s+&quot;([^&]+)&quot;\s*&gt;\}\}([\s\S]*?)\{\{&lt;\s*\/wikiref\s*&gt;\}\}/g,
		(_match, rawSlug, rawLabel) => {
			const slug = String(rawSlug).trim();
			const entry = wikiMap.get(slug);
			if (!entry) return rawLabel;
			const summary = escapeHtml(entry.data.rawSummary || entry.data.summary);
			return `<span class="wiki-ref" tabindex="0">${rawLabel}<span class="wiki-ref-tooltip"><span class="wiki-ref-summary">${summary}</span> <a class="wiki-ref-more post-src-link" href="/wiki/${slug}/">[read more]</a></span></span>`;
		},
	);

	return html;
}
