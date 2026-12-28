import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { themeConfig } from 'virtual:srplife/config';
import { filterPublished, sortByDateDesc } from '../../utils/content.ts';
import { buildRssXml } from '../../utils/rss.ts';

export const GET: APIRoute = async () => {
	const entries = sortByDateDesc(
		filterPublished(await getCollection('wiki')).filter((w) => w.data.category.length > 0),
	);
	const xml = buildRssXml({
		config: themeConfig,
		title: `Categories - ${themeConfig.title}`,
		feedPath: '/category/feed.xml',
		posts: entries,
		categorySource: 'category',
	});
	return new Response(xml, {
		headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
	});
};
