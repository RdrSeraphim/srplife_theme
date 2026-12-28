import type { ThemeConfig } from '../config.ts';
import type { AnyEntry } from './content.ts';
import { formatRssDate } from './content.ts';

function escapeXml(str: string): string {
	return str
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&apos;');
}

export interface RssOptions {
	config: ThemeConfig;
	title: string;
	feedPath: string;
	posts: AnyEntry[];
	categorySource?: 't' | 'series' | 'category';
}

export function buildRssXml(opts: RssOptions): string {
	const baseURL = opts.config.baseURL.replace(/\/+$/, '') + '/';
	const feedURL = new URL(opts.feedPath.replace(/^\/+/, ''), baseURL).toString();
	const xslURL = new URL('rss-style.xsl', baseURL).toString();
	const lastBuild =
		opts.posts.length > 0 ? formatRssDate(opts.posts[0].data.date) : formatRssDate(new Date());

	const items = opts.posts
		.map((entry) => {
			const relPath =
				entry.data.section === 'wiki' ? `wiki/${entry.data.slug}/` : `${entry.data.slug}/`;
			const link = new URL(relPath, baseURL).toString();
			const cats =
				opts.categorySource === 'series'
					? entry.data.series
					: opts.categorySource === 'category'
						? entry.data.category
						: opts.categorySource === 't'
							? entry.data.t
							: [];
			const catXml = cats.map((c) => `      <category>${escapeXml(c)}</category>`).join('\n');
			return [
				'    <item>',
				`      <title>${escapeXml(entry.data.title)}</title>`,
				`      <link>${escapeXml(link)}</link>`,
				`      <pubDate>${formatRssDate(entry.data.date)}</pubDate>`,
				`      <guid>${escapeXml(link)}</guid>`,
				`      <description>${escapeXml(entry.data.summary)}</description>`,
				catXml,
				'    </item>',
			]
				.filter(Boolean)
				.join('\n');
		})
		.join('\n');

	return `<?xml version="1.0" encoding="utf-8" standalone="yes"?>
<?xml-stylesheet type="text/xsl" href="${escapeXml(xslURL)}"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${escapeXml(opts.title)}</title>
    <link>${escapeXml(baseURL)}</link>
    <description>${escapeXml(opts.config.description || `Recent content on ${opts.title}`)}</description>
    <generator>Astro</generator>
    <language>${escapeXml(opts.config.locale)}</language>
    <lastBuildDate>${lastBuild}</lastBuildDate>
    <path>${escapeXml(opts.feedPath)}</path>
    <atom:link href="${escapeXml(feedURL)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;
}
