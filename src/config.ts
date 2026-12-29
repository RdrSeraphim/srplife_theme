import { z } from 'astro/zod';

export const MenuItemSchema: z.ZodType<MenuItem> = z.lazy(() =>
	z.object({
		name: z.string(),
		url: z.string(),
		weight: z.number().default(0),
		children: z.array(MenuItemSchema).optional(),
	}),
);

export interface MenuItem {
	name: string;
	url: string;
	weight?: number;
	children?: MenuItem[];
}

export const SocialLinkSchema = z.object({
	icon: z.string(),
	pack: z.enum(['lucide', 'simpleicons']).default('lucide'),
	url: z.string(),
	order: z.number().default(0),
	label: z.string().optional(),
});

export type SocialLink = z.infer<typeof SocialLinkSchema>;

export const IndieWebSchema = z.object({
	fullName: z.string().optional(),
	honorificPrefix: z.string().optional(),
	givenName: z.string().optional(),
	additionalName: z.string().optional(),
	familyName: z.string().optional(),
	nicknames: z.array(z.string()).default([]),
	jobTitle: z.string().optional(),
	photoURL: z.string().optional(),
	urls: z.array(z.string()).default([]),
	emails: z.array(z.string()).default([]),
	note: z.string().optional(),
	region: z.string().optional(),
	regionFull: z.string().optional(),
	country: z.string().optional(),
	birthday: z.string().optional(),
	sex: z.string().optional(),
});

export const GiscusSchema = z.object({
	repo: z.string(),
	repoId: z.string(),
	category: z.string(),
	categoryId: z.string(),
	mapping: z.string().default('pathname'),
	reactionsEnabled: z.string().default('1'),
	emitMetadata: z.string().default('0'),
	inputPosition: z.string().default('top'),
	lang: z.string().default('en'),
	loading: z.string().default('lazy'),
});

export const WebmentionSchema = z.object({
	webmentionURL: z.string(),
	pingbackURL: z.string(),
});

export const ThemeConfigSchema = z.object({
	title: z.string(),
	description: z.string().default(''),
	author: z.string().default(''),
	bio: z.string().default(''),
	locale: z.string().default('en-US'),
	copyright: z.string().default(''),
	baseURL: z.string().default('http://localhost:8787/'),
	profileImage: z.string().optional(),
	contentDir: z.string().default('src/content'),
	contentRepo: z.string().optional(),
	enableGitInfo: z.boolean().default(true),
	pagination: z
		.object({
			pagerSize: z.number().int().positive().default(6),
		})
		.prefault({}),
	menus: z
		.object({
			main: z.array(MenuItemSchema).default([]),
		})
		.prefault({}),
	social: z
		.object({
			twitter: z.string().optional(),
		})
		.prefault({}),
	socialLinks: z.record(z.string(), SocialLinkSchema).default({}),
	indieweb: IndieWebSchema.optional(),
	giscus: GiscusSchema.optional(),
	webmention: WebmentionSchema.optional(),
	search: z
		.object({
			enabled: z.boolean().default(true),
		})
		.prefault({}),
});

export type ThemeConfig = z.infer<typeof ThemeConfigSchema>;
export type ThemeConfigInput = z.input<typeof ThemeConfigSchema>;
