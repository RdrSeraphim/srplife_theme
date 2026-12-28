import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { themeConfig } from 'virtual:srplife/config';
import { filterPublished, sortByDateDesc } from '../../utils/content.ts';
import { buildRssXml } from '../../utils/rss.ts';

export const GET: APIRoute = async () => {
	const posts = sortByDateDesc(
		filterPublished(await getCollection('posts')).filter((p) => p.data.series.length > 0),
	);
	const xml = buildRssXml({
		config: themeConfig,
		title: `Series - ${themeConfig.title}`,
		feedPath: '/series/feed.xml',
		posts,
		categorySource: 'series',
	});
	return new Response(xml, {
		headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
	});
};
