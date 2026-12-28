import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { themeConfig } from 'virtual:srplife/config';
import { filterPublished, sortByDateDesc, urlize } from '../../../utils/content.ts';
import { buildRssXml } from '../../../utils/rss.ts';

export async function getStaticPaths() {
	const posts = sortByDateDesc(filterPublished(await getCollection('posts')));
	const tagMap = new Map<string, { name: string; posts: typeof posts }>();

	for (const post of posts) {
		for (const tag of post.data.t) {
			const slug = urlize(tag);
			const existing = tagMap.get(slug);
			if (existing) {
				existing.posts.push(post);
			} else {
				tagMap.set(slug, { name: tag, posts: [post] });
			}
		}
	}

	return [...tagMap.entries()].map(([slug, { name, posts: tagPosts }]) => ({
		params: { tag: slug },
		props: { tagName: name, tagSlug: slug, posts: tagPosts },
	}));
}

export const GET: APIRoute = ({ props }) => {
	const { tagName, tagSlug, posts } = props as {
		tagName: string;
		tagSlug: string;
		posts: Awaited<ReturnType<typeof getCollection<'posts'>>>;
	};
	const xml = buildRssXml({
		config: themeConfig,
		title: `${tagName} - ${themeConfig.title}`,
		feedPath: `/t/${tagSlug}/feed.xml`,
		posts,
		categorySource: 't',
	});
	return new Response(xml, {
		headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
	});
};
