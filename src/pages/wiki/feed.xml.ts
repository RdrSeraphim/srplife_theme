import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { themeConfig } from 'virtual:srplife/config';
import { filterPublished, sortByDateDesc } from '../../utils/content.ts';
import { buildRssXml } from '../../utils/rss.ts';

export const GET: APIRoute = async () => {
	const entries = sortByDateDesc(filterPublished(await getCollection('wiki')));
	const xml = buildRssXml({
		config: themeConfig,
		title: `Wiki - ${themeConfig.title}`,
		feedPath: '/wiki/feed.xml',
		posts: entries,
		categorySource: 'category',
	});
	return new Response(xml, {
		headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
	});
};
