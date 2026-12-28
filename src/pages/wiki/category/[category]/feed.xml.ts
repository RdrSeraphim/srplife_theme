import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { themeConfig } from 'virtual:srplife/config';
import { filterPublished, sortByDateDesc, urlize } from '../../../../utils/content.ts';
import { buildRssXml } from '../../../../utils/rss.ts';

export async function getStaticPaths() {
	const entries = sortByDateDesc(filterPublished(await getCollection('wiki')));
	const catMap = new Map<string, { name: string; entries: typeof entries }>();

	for (const entry of entries) {
		for (const cat of entry.data.category) {
			const slug = urlize(cat);
			const existing = catMap.get(slug);
			if (existing) {
				existing.entries.push(entry);
			} else {
				catMap.set(slug, { name: cat, entries: [entry] });
			}
		}
	}

	return [...catMap.entries()].map(([slug, { name, entries: catEntries }]) => ({
		params: { category: slug },
		props: { categoryName: name, categorySlug: slug, entries: catEntries },
	}));
}

export const GET: APIRoute = ({ props }) => {
	const { categoryName, categorySlug, entries } = props as {
		categoryName: string;
		categorySlug: string;
		entries: Awaited<ReturnType<typeof getCollection<'wiki'>>>;
	};
	const xml = buildRssXml({
		config: themeConfig,
		title: `${categoryName} - ${themeConfig.title}`,
		feedPath: `/wiki/category/${categorySlug}/feed.xml`,
		posts: entries,
		categorySource: 'category',
	});
	return new Response(xml, {
		headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
	});
};
