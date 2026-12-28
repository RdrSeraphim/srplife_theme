import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { themeConfig } from 'virtual:srplife/config';
import { filterPublished, sortByDateDesc } from '../../utils/content.ts';
import { buildRssXml } from '../../utils/rss.ts';

export const GET: APIRoute = async () => {
	const posts = sortByDateDesc(filterPublished(await getCollection('posts')));
	const xml = buildRssXml({
		config: themeConfig,
		title: `Posts - ${themeConfig.title}`,
		feedPath: '/posts/feed.xml',
		posts,
		categorySource: 't',
	});
	return new Response(xml, {
		headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
	});
};
