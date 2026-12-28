import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { themeConfig } from 'virtual:srplife/config';
import { filterPublished, sortByDateDesc } from '../../utils/content.ts';
import { buildRssXml } from '../../utils/rss.ts';

export const GET: APIRoute = async () => {
	const pages = sortByDateDesc(filterPublished(await getCollection('pages')));
	const xml = buildRssXml({
		config: themeConfig,
		title: `Pages - ${themeConfig.title}`,
		feedPath: '/pages/feed.xml',
		posts: pages,
	});
	return new Response(xml, {
		headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
	});
};
