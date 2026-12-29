import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { unified } from '@astrojs/markdown-remark';
import remarkDirective from 'remark-directive';
import { ThemeConfigSchema, type ThemeConfigInput } from './config.ts';
import {
	remarkSrplife,
	remarkTextExtras,
	rehypeSrplifeImages,
	rehypeSrplifeFootnotes,
} from './plugins/index.ts';

export type { ThemeConfig, ThemeConfigInput, MenuItem, SocialLink } from './config.ts';
export { ThemeConfigSchema } from './config.ts';

const themeDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const VIRTUAL_CONFIG_ID = 'virtual:srplife/config';
const RESOLVED_CONFIG_ID = '\0' + VIRTUAL_CONFIG_ID;

const MIME_TYPES: Record<string, string> = {
	'.jpg': 'image/jpeg',
	'.jpeg': 'image/jpeg',
	'.png': 'image/png',
	'.webp': 'image/webp',
	'.avif': 'image/avif',
	'.gif': 'image/gif',
	'.svg': 'image/svg+xml',
};

export function srplifeTheme(userConfig: ThemeConfigInput): AstroIntegration {
	const config = ThemeConfigSchema.parse(userConfig);

	return {
		name: 'srplife-theme',
		hooks: {
			'astro:config:setup': ({ config: astroConfig, updateConfig, injectRoute }) => {
				const siteRoot = fileURLToPath(astroConfig.root);
				const outDir = fileURLToPath(astroConfig.outDir);
				const wikiDir = path.join(siteRoot, 'src/content/wiki');
				const contentDir = path.join(siteRoot, 'src/content');

				const vitePlugin = {
					name: 'srplife-theme-virtual',
					resolveId(id: string) {
						if (id === VIRTUAL_CONFIG_ID) return RESOLVED_CONFIG_ID;
						return null;
					},
					load(id: string) {
						if (id === RESOLVED_CONFIG_ID) {
							return [
								`export const themeConfig = ${JSON.stringify(config)};`,
								`export const siteRoot = ${JSON.stringify(siteRoot)};`,
								`export const outDir = ${JSON.stringify(outDir)};`,
								`export const contentDir = ${JSON.stringify(contentDir)};`,
								`export const themeDir = ${JSON.stringify(themeDir)};`,
								`export default themeConfig;`,
							].join('\n');
						}
						return null;
					},
					configureServer(server: {
						middlewares: {
							use: (
								prefix: string,
								handler: (req: any, res: any, next: () => void) => void,
							) => void;
						};
					}) {
						server.middlewares.use('/_srplife-img/', (req, res, next) => {
							const rawUrl = (req.url || '').split('?')[0];
							const relPath = decodeURIComponent(rawUrl).replace(/^\/+/, '');
							const absPath = path.resolve(siteRoot, relPath);
							const normalizedRoot = path.resolve(siteRoot) + path.sep;
							if (!absPath.startsWith(normalizedRoot)) {
								res.statusCode = 403;
								res.end('Forbidden');
								return;
							}
							if (!fs.existsSync(absPath) || !fs.statSync(absPath).isFile()) {
								next();
								return;
							}
							const ext = path.extname(absPath).toLowerCase();
							res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
							fs.createReadStream(absPath).pipe(res);
						});
					},
				};

				const caddyfileGrammar = JSON.parse(
					fs.readFileSync(
						path.join(themeDir, 'src/assets/grammars/caddyfile.tmLanguage.json'),
						'utf8',
					),
				);

				updateConfig({
					site: config.baseURL,
					compressHTML: true,
					markdown: {
						processor: unified({
							remarkPlugins: [
								remarkDirective,
								[remarkSrplife, { wikiDir }],
								remarkTextExtras,
							],
							rehypePlugins: [
								rehypeSrplifeImages,
								rehypeSrplifeFootnotes,
							],
						}),
						shikiConfig: {
							theme: 'catppuccin-mocha',
							wrap: false,
							langs: [
								{
									...caddyfileGrammar,
									name: 'caddyfile',
									aliases: ['caddy', 'Caddyfile'],
								},
							],
						},
					},
					vite: {
						plugins: [vitePlugin],
						server: {
							fs: {
								allow: [siteRoot, themeDir],
							},
						},
					},
				});

				const routes: Array<[string, string]> = [
					['/', 'src/pages/index.astro'],
					['/page/[page]', 'src/pages/page/[page].astro'],
					['/[slug]', 'src/pages/[slug].astro'],
					['/wiki', 'src/pages/wiki/index.astro'],
					['/wiki/page/[page]', 'src/pages/wiki/page/[page].astro'],
					['/wiki/[slug]', 'src/pages/wiki/[slug].astro'],
					['/wiki/feed.xml', 'src/pages/wiki/feed.xml.ts'],
					['/wiki/category/[category]', 'src/pages/wiki/category/[category]/index.astro'],
					['/wiki/category/[category]/feed.xml', 'src/pages/wiki/category/[category]/feed.xml.ts'],
					[
						'/wiki/category/[category]/page/[page]',
						'src/pages/wiki/category/[category]/page/[page].astro',
					],
					['/posts/feed.xml', 'src/pages/posts/feed.xml.ts'],
					['/pages/feed.xml', 'src/pages/pages/feed.xml.ts'],
					['/category/feed.xml', 'src/pages/category/feed.xml.ts'],
					['/t/feed.xml', 'src/pages/t/feed.xml.ts'],
					['/t/[tag]', 'src/pages/t/[tag]/index.astro'],
					['/t/[tag]/page/[page]', 'src/pages/t/[tag]/page/[page].astro'],
					['/t/[tag]/feed.xml', 'src/pages/t/[tag]/feed.xml.ts'],
					['/series', 'src/pages/series/index.astro'],
					['/series/feed.xml', 'src/pages/series/feed.xml.ts'],
					['/series/[series]', 'src/pages/series/[series]/index.astro'],
					['/series/[series]/page/[page]', 'src/pages/series/[series]/page/[page].astro'],
					['/series/[series]/feed.xml', 'src/pages/series/[series]/feed.xml.ts'],
					['/feed.xml', 'src/pages/feed.xml.ts'],
					['/sitemap.xml', 'src/pages/sitemap.xml.ts'],
					['/404', 'src/pages/404.astro'],
					['/css/giscus.css', 'src/pages/css/giscus.css.ts'],
					['/rss-style.xsl', 'src/pages/rss-style.xsl.ts'],
				];

				for (const [pattern, entrypoint] of routes) {
					injectRoute({
						pattern,
						entrypoint: path.join(themeDir, entrypoint),
					});
				}
			},
		},
	};
}

export default srplifeTheme;
