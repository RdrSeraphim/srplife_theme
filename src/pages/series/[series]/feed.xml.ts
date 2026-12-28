import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { themeConfig } from 'virtual:srplife/config';
import { filterPublished, sortByDateAsc, urlize } from '../../../utils/content.ts';
import { buildRssXml } from '../../../utils/rss.ts';

export async function getStaticPaths() {
	const posts = sortByDateAsc(filterPublished(await getCollection('posts')));
	const seriesMap = new Map<string, { name: string; posts: typeof posts }>();

	for (const post of posts) {
		for (const s of post.data.series) {
			const slug = urlize(s);
			const existing = seriesMap.get(slug);
			if (existing) {
				existing.posts.push(post);
			} else {
				seriesMap.set(slug, { name: s, posts: [post] });
			}
		}
	}

	return [...seriesMap.entries()].map(([slug, { name, posts: sPosts }]) => ({
		params: { series: slug },
		props: { seriesName: name, seriesSlug: slug, posts: sPosts },
	}));
}

export const GET: APIRoute = ({ props }) => {
	const { seriesName, seriesSlug, posts } = props as {
		seriesName: string;
		seriesSlug: string;
		posts: Awaited<ReturnType<typeof getCollection<'posts'>>>;
	};
	const xml = buildRssXml({
		config: themeConfig,
		title: `${seriesName} - ${themeConfig.title}`,
		feedPath: `/series/${seriesSlug}/feed.xml`,
		posts,
		categorySource: 'series',
	});
	return new Response(xml, {
		headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
	});
};
