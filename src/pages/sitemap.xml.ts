import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { themeConfig } from 'virtual:srplife/config';
import { filterPublished, formatIsoDate, urlize } from '../utils/content.ts';

function escapeXml(str: string): string {
	return str
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&apos;');
}

interface SitemapEntry {
	loc: string;
	lastmod?: string;
}

export const GET: APIRoute = async () => {
	const baseURL = themeConfig.baseURL.replace(/\/+$/, '') + '/';
	const toUrl = (relPath: string) => new URL(relPath.replace(/^\/+/, ''), baseURL).toString();

	const posts = filterPublished(await getCollection('posts'));
	const wiki = filterPublished(await getCollection('wiki'));
	const pages = filterPublished(await getCollection('pages'));

	const entries: SitemapEntry[] = [
		{ loc: toUrl('/') },
		{ loc: toUrl('/wiki/') },
		{ loc: toUrl('/series/') },
	];

	const seen = new Set<string>(entries.map((e) => e.loc));
	const add = (loc: string, lastmod?: string) => {
		if (seen.has(loc)) return;
		seen.add(loc);
		entries.push({ loc, lastmod });
	};

	for (const post of posts) {
		add(toUrl(`/${post.data.slug}/`), formatIsoDate(post.data.lastmod, post.data.lastmodRaw));
	}
	for (const page of pages) {
		add(toUrl(`/${page.data.slug}/`), formatIsoDate(page.data.lastmod, page.data.lastmodRaw));
	}
	for (const item of wiki) {
		add(
			toUrl(`/wiki/${item.data.slug}/`),
			formatIsoDate(item.data.lastmod, item.data.lastmodRaw),
		);
	}

	const tags = new Set<string>();
	const series = new Set<string>();
	for (const post of posts) {
		for (const t of post.data.t) tags.add(urlize(t));
		for (const s of post.data.series) series.add(urlize(s));
	}
	const categories = new Set<string>();
	for (const item of wiki) {
		for (const c of item.data.category) categories.add(urlize(c));
	}

	for (const t of [...tags].sort()) add(toUrl(`/t/${t}/`));
	for (const s of [...series].sort()) add(toUrl(`/series/${s}/`));
	for (const c of [...categories].sort()) add(toUrl(`/wiki/category/${c}/`));

	const body = entries
		.map((e) =>
			e.lastmod
				? `  <url>\n    <loc>${escapeXml(e.loc)}</loc>\n    <lastmod>${escapeXml(e.lastmod)}</lastmod>\n  </url>`
				: `  <url>\n    <loc>${escapeXml(e.loc)}</loc>\n  </url>`,
		)
		.join('\n');

	const xml = `<?xml version="1.0" encoding="utf-8" standalone="yes"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;

	return new Response(xml, {
		headers: { 'Content-Type': 'application/xml; charset=utf-8' },
	});
};
