import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Loader } from 'astro/loaders';
import { parseFrontmatter, stripMarkdownForSummary } from './utils/frontmatter.ts';

export interface SrplifeLoaderOptions {
	base: string;
	section: 'posts' | 'wiki' | 'pages';
}

export interface GitCommitInfo {
	commitDate: string;
	hash: string;
	abbreviatedHash: string;
}

function getGitInfo(filePath: string, cwd: string): GitCommitInfo | undefined {
	try {
		const out = execFileSync(
			'git',
			['log', '-1', '--format=%cI|%H|%h', '--', filePath],
			{ cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
		).trim();
		if (!out) return undefined;
		const [commitDate, hash, abbreviatedHash] = out.split('|');
		if (!commitDate || !hash || !abbreviatedHash) return undefined;
		return { commitDate, hash, abbreviatedHash };
	} catch {
		return undefined;
	}
}

async function walkMarkdownFiles(dir: string): Promise<string[]> {
	const results: string[] = [];
	let entries: import('node:fs').Dirent[];
	try {
		entries = await fs.readdir(dir, { withFileTypes: true });
	} catch {
		return results;
	}

	for (const entry of entries) {
		const fullPath = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			results.push(...(await walkMarkdownFiles(fullPath)));
		} else if (
			entry.isFile() &&
			(entry.name.endsWith('.md') || entry.name.endsWith('.mdx')) &&
			entry.name !== '_index.md'
		) {
			results.push(fullPath);
		}
	}
	return results;
}

function toDate(value: unknown): Date | undefined {
	if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
	if (typeof value === 'string' || typeof value === 'number') {
		const d = new Date(value);
		if (!Number.isNaN(d.getTime())) return d;
	}
	return undefined;
}

function normalizeStringArray(value: unknown): string[] {
	if (Array.isArray(value)) {
		return value.map((v) => String(v).trim()).filter(Boolean);
	}
	if (typeof value === 'string' && value.trim()) {
		return [value.trim()];
	}
	return [];
}

function computeReadingTime(text: string): number {
	const plain = stripMarkdownForSummary(text, Number.MAX_SAFE_INTEGER);
	const words = plain.split(/\s+/).filter(Boolean).length;
	return Math.max(1, Math.ceil(words / 200));
}

export function srplifeLoader(options: SrplifeLoaderOptions): Loader {
	return {
		name: `srplife-loader-${options.section}`,
		load: async ({ store, config, parseData, renderMarkdown, generateDigest, logger }) => {
			const siteRoot = fileURLToPath(config.root);
			const baseDir = path.resolve(siteRoot, options.base);
			const files = await walkMarkdownFiles(baseDir);

			store.clear();

			for (const fullPath of files) {
				try {
					const raw = await fs.readFile(fullPath, 'utf8');
					const { data: fm, body, rawDates } = parseFrontmatter(raw);

					const relToSite = path.relative(siteRoot, fullPath).replace(/\\/g, '/');
					const relToBase = path.relative(baseDir, fullPath).replace(/\\/g, '/');
					const fileName = path.basename(fullPath, path.extname(fullPath));
					const parentDirName = path.basename(path.dirname(fullPath));
					const isBundle = fileName === 'index';

					const slug =
						typeof fm.slug === 'string' && fm.slug.trim()
							? fm.slug.trim()
							: isBundle
								? parentDirName
								: fileName;

					const dirPath = path
						.relative(siteRoot, path.dirname(fullPath))
						.replace(/\\/g, '/');

					const sourcePath = relToSite.replace(/^src\//, '');
					const date = toDate(fm.date) ?? new Date(0);
					const lastmod = toDate(fm.lastmod) ?? date;
					const draft = Boolean(fm.draft ?? false);
					const title = typeof fm.title === 'string' ? fm.title : slug;
					const tags = normalizeStringArray(fm.t ?? fm.tags);
					const series = normalizeStringArray(fm.series);
					const categories = normalizeStringArray(fm.category);
					const rawSummary =
						typeof fm.summary === 'string' && fm.summary.trim()
							? fm.summary.trim()
							: typeof fm.description === 'string' && fm.description.trim()
								? fm.description.trim()
								: '';
					const cleanRawSummary = rawSummary
						? rawSummary.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
						: '';
					const summary = rawSummary
						? stripMarkdownForSummary(rawSummary, Number.MAX_SAFE_INTEGER)
						: stripMarkdownForSummary(body);
					const readingTime = computeReadingTime(body);
					const gitInfo = getGitInfo(fullPath, siteRoot);

					const data = await parseData({
						id: slug,
						filePath: relToSite,
						data: {
							...fm,
							title,
							slug,
							section: options.section,
							date,
							dateRaw: rawDates.date,
							lastmod,
							lastmodRaw: rawDates.lastmod ?? rawDates.date,
							draft,
							summary,
							rawSummary: cleanRawSummary || undefined,
							description:
								typeof fm.description === 'string' && fm.description.trim()
									? fm.description.trim()
									: undefined,
							t: tags,
							series,
							category: categories,
							cover: typeof fm.cover === 'string' ? fm.cover : undefined,
							cover_alt: typeof fm.cover_alt === 'string' ? fm.cover_alt : undefined,
							feature_image:
								typeof fm.feature_image === 'string' ? fm.feature_image : undefined,
							feature_image_alt:
								typeof fm.feature_image_alt === 'string'
									? fm.feature_image_alt
									: undefined,
							show_title_and_feature_image:
								typeof fm.show_title_and_feature_image === 'boolean'
									? fm.show_title_and_feature_image
									: true,
							readingTime,
							sourcePath,
							dirPath,
							relPath: relToBase,
							gitInfo,
						},
					});

					const rendered = await renderMarkdown(body);
					const digest = generateDigest(raw);

					store.set({
						id: slug,
						data,
						body,
						filePath: relToSite,
						rendered,
						digest,
					});
				} catch (err) {
					logger.error(`Failed to load ${fullPath}: ${String(err)}`);
					throw err;
				}
			}
		},
	};
}
