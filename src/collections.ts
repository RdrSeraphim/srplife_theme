import path from 'node:path';
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { srplifeLoader } from './loader.ts';

const GitInfoSchema = z.object({
	commitDate: z.string(),
	hash: z.string(),
	abbreviatedHash: z.string(),
});

export const EntrySchema = z.object({
	title: z.string(),
	slug: z.string(),
	section: z.enum(['posts', 'wiki', 'pages']),
	date: z.coerce.date(),
	dateRaw: z.string().optional(),
	lastmod: z.coerce.date(),
	lastmodRaw: z.string().optional(),
	draft: z.boolean().default(false),
	summary: z.string().default(''),
	rawSummary: z.string().optional(),
	description: z.string().optional(),
	t: z.array(z.string()).default([]),
	series: z.array(z.string()).default([]),
	category: z.array(z.string()).default([]),
	cover: z.string().optional(),
	cover_alt: z.string().optional(),
	feature_image: z.string().optional(),
	feature_image_alt: z.string().optional(),
	show_title_and_feature_image: z.boolean().default(true),
	readingTime: z.number().int().positive().default(1),
	sourcePath: z.string(),
	dirPath: z.string(),
	relPath: z.string(),
	gitInfo: GitInfoSchema.optional(),
});

export type SrplifeEntryData = z.infer<typeof EntrySchema>;

export function defineSrplifeCollections(contentDir = 'src/content') {
	return {
		posts: defineCollection({
			loader: srplifeLoader({
				base: path.posix.join(contentDir, 'posts'),
				section: 'posts',
			}),
			schema: EntrySchema,
		}),
		wiki: defineCollection({
			loader: srplifeLoader({
				base: path.posix.join(contentDir, 'wiki'),
				section: 'wiki',
			}),
			schema: EntrySchema,
		}),
		pages: defineCollection({
			loader: srplifeLoader({
				base: path.posix.join(contentDir, 'pages'),
				section: 'pages',
			}),
			schema: EntrySchema,
		}),
	};
}
