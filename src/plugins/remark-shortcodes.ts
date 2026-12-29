import fs from 'node:fs';
import path from 'node:path';
import { visit } from 'unist-util-visit';
import { toString as mdastToString } from 'mdast-util-to-string';
import { parseFrontmatter, stripMarkdownForSummary } from '../utils/frontmatter.ts';

interface WikiMeta {
	slug: string;
	title: string;
	summary: string;
}

export interface RemarkSrplifeOptions {
	wikiDir: string;
}

function escapeHtml(str: string): string {
	return str
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

function loadWikiIndex(wikiDir: string): Map<string, WikiMeta> {
	const map = new Map<string, WikiMeta>();
	if (!wikiDir || !fs.existsSync(wikiDir)) return map;

	const walk = (dir: string) => {
		let entries: fs.Dirent[];
		try {
			entries = fs.readdirSync(dir, { withFileTypes: true });
		} catch {
			return;
		}
		for (const entry of entries) {
			const fullPath = path.join(dir, entry.name);
			if (entry.isDirectory()) {
				walk(fullPath);
			} else if (
				entry.isFile() &&
				(entry.name.endsWith('.md') || entry.name.endsWith('.mdx')) &&
				entry.name !== '_index.md'
			) {
				try {
					const raw = fs.readFileSync(fullPath, 'utf8');
					const { data, body } = parseFrontmatter(raw);
					const fileName = path.basename(fullPath, path.extname(fullPath));
					const slug =
						typeof data.slug === 'string' && data.slug.trim()
							? data.slug.trim()
							: fileName === 'index'
								? path.basename(path.dirname(fullPath))
								: fileName;
					const title = typeof data.title === 'string' ? data.title : slug;
					const rawSummary =
						typeof data.summary === 'string' && data.summary.trim()
							? data.summary.trim()
							: typeof data.description === 'string' && data.description.trim()
								? data.description.trim()
								: '';
					const summary = rawSummary || stripMarkdownForSummary(body);
					map.set(slug, { slug, title, summary });
				} catch {
					// ignore unreadable wiki file
				}
			}
		}
	};

	walk(wikiDir);
	return map;
}

function buildWikiRefHtml(slug: string, label: string | undefined, wikiMap: Map<string, WikiMeta>): string {
	const entry = wikiMap.get(slug);
	if (!entry) {
		console.warn(`[srplife-theme] wikiref target not found: ${slug}`);
		return escapeHtml(label || slug);
	}
	const display = escapeHtml(label || entry.title);
	const summary = escapeHtml(entry.summary);
	return `<span class="wiki-ref" tabindex="0">${display}<span class="wiki-ref-tooltip"><span class="wiki-ref-summary">${summary}</span> <a class="wiki-ref-more post-src-link" href="/wiki/${escapeHtml(slug)}/">[read more]</a></span></span>`;
}

function buildAbbvHtml(text: string, description: string): string {
	const display = escapeHtml(text);
	const summary = escapeHtml(description.trim());
	return `<span class="wiki-ref" tabindex="0">${display}<span class="wiki-ref-tooltip"><span class="wiki-ref-summary">${summary}</span></span></span>`;
}

function markLazyGalleryImage(img: any): any {
	const existingData = img.data ?? {};
	const existingHProps = existingData.hProperties ?? {};
	return {
		...img,
		data: {
			...existingData,
			hProperties: {
				...existingHProps,
				loading: existingHProps.loading ?? 'lazy',
				decoding: existingHProps.decoding ?? 'async',
			},
		},
	};
}

function buildGalleryHtml(node: any): any {
	const attrs = node.attributes || {};
	const caption: string = typeof attrs.caption === 'string' ? attrs.caption : '';

	const rowNodes: any[] = [];
	for (const child of node.children || []) {
		if (child.type === 'paragraph') {
			const images: any[] = [];
			for (const inline of child.children || []) {
				if (inline.type === 'image') {
					images.push(inline);
				}
			}
			if (images.length > 0) {
				rowNodes.push({
					type: 'paragraph',
					data: {
						hName: 'div',
						hProperties: { className: ['kg-gallery-row'] },
					},
					children: images.map((img) => ({
						type: 'paragraph',
						data: {
							hName: 'div',
							hProperties: {
								className: ['kg-gallery-image'],
								style: 'flex: 1 1 0%;',
							},
						},
						children: [markLazyGalleryImage(img)],
					})),
				});
			}
		} else if (child.type === 'image') {
			rowNodes.push({
				type: 'paragraph',
				data: {
					hName: 'div',
					hProperties: { className: ['kg-gallery-row'] },
				},
				children: [
					{
						type: 'paragraph',
						data: {
							hName: 'div',
							hProperties: {
								className: ['kg-gallery-image'],
								style: 'flex: 1 1 0%;',
							},
						},
						children: [markLazyGalleryImage(child)],
					},
				],
			});
		}
	}

	const containerChildren: any[] = [
		{
			type: 'containerDirective',
			data: {
				hName: 'div',
				hProperties: { className: ['kg-gallery-container'] },
			},
			children: rowNodes,
		},
	];

	if (caption) {
		containerChildren.push({
			type: 'html',
			value: `<figcaption><p><span style="white-space: pre-wrap;">${escapeHtml(caption)}</span></p></figcaption>`,
		});
	}

	return {
		type: 'containerDirective',
		data: {
			hName: 'figure',
			hProperties: {
				className: caption
					? ['kg-card', 'kg-gallery-card', 'kg-width-wide', 'kg-card-hascaption']
					: ['kg-card', 'kg-gallery-card', 'kg-width-wide'],
			},
		},
		children: containerChildren,
	};
}

function restoreUnknownDirective(node: any, prefix: string): { type: 'text'; value: string } {
	let text = `${prefix}${node.name}`;
	const label = mdastToString(node);
	if (label) {
		text += `[${label}]`;
	}
	const attrs = node.attributes || {};
	const entries = Object.entries(attrs).filter(([, v]) => v !== undefined && v !== null);
	if (entries.length > 0) {
		const serialized = entries
			.map(([k, v]) => (v === '' ? k : `${k}="${String(v)}"`))
			.join(' ');
		text += `{${serialized}}`;
	}
	return { type: 'text', value: text };
}

export function remarkSrplife(options: RemarkSrplifeOptions) {
	return (tree: any) => {
		const wikiMap = loadWikiIndex(options.wikiDir);

		// 1. Handle remark-directive nodes
		visit(tree, (node: any, index: number | undefined, parent: any) => {
			if (!parent || index === undefined) return;

			if (node.type === 'containerDirective') {
				const name = node.name;
				const attrs = node.attributes || {};

				if (name === 'callout') {
					const emoji = typeof attrs.emoji === 'string' ? attrs.emoji : '';
					const children: any[] = [];
					if (emoji) {
						children.push({
							type: 'html',
							value: `<div class="kg-callout-emoji">${escapeHtml(emoji)}</div>`,
						});
					}
					children.push({
						type: 'containerDirective',
						data: {
							hName: 'div',
							hProperties: { className: ['kg-callout-content'] },
						},
						children: node.children || [],
					});
					parent.children[index] = {
						type: 'containerDirective',
						data: {
							hName: 'div',
							hProperties: { className: ['kg-card', 'kg-callout-card', 'kg-callout-card-grey'] },
						},
						children,
					};
					return;
				}

				if (name === 'gallery') {
					parent.children[index] = buildGalleryHtml(node);
					return;
				}
			}

			if (node.type === 'leafDirective') {
				const name = node.name;
				const attrs = node.attributes || {};

				if (name === 'yt') {
					const id = typeof attrs.id === 'string' ? attrs.id : '';
					if (id) {
						const start = attrs.start ?? '0';
						const end = attrs.end ?? '0';
						const loop = attrs.loop === 'true' || attrs.loop === '1' ? '1' : '0';
						const params = new URLSearchParams({
							feature: 'oembed',
							end: String(end),
							start: String(start),
							loop,
						});
						const src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?${params.toString()}`;
						const caption = mdastToString(node).trim();
						const captionHtml = caption
							? `<figcaption><p><span style="white-space: pre-wrap;">${escapeHtml(caption)}</span></p></figcaption>`
							: '';
						parent.children[index] = {
							type: 'html',
							value: `<figure class="kg-card kg-embed-card${caption ? ' kg-card-hascaption' : ''}"><iframe width="200" height="150" src="${escapeHtml(src)}" style="border: 0;" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen title="YouTube video"></iframe>${captionHtml}</figure>`,
						};
						return;
					}
				}

				if (name === 'img') {
					const src = typeof attrs.src === 'string' ? attrs.src : '';
					if (src) {
						const alt = typeof attrs.alt === 'string' ? attrs.alt : '';
						const width = attrs.width ? ` width="${escapeHtml(String(attrs.width))}"` : '';
						const height = attrs.height ? ` height="${escapeHtml(String(attrs.height))}"` : '';
						const altAttr = alt ? ` alt="${escapeHtml(alt)}"` : '';
						const caption = mdastToString(node).trim();
						const captionHtml = caption
							? `<figcaption><span style="white-space: pre-wrap;">${escapeHtml(caption)}</span></figcaption>`
							: '';
						parent.children[index] = {
							type: 'html',
							value: `<figure class="kg-card kg-image-card${caption ? ' kg-card-hascaption' : ''}"><img src="${escapeHtml(src)}" class="kg-image"${width}${height}${altAttr} loading="lazy" decoding="async" />${captionHtml}</figure>`,
						};
						return;
					}
				}

				parent.children[index] = restoreUnknownDirective(node, '::');
				return;
			}

			if (node.type === 'textDirective') {
				const name = node.name;
				const attrs = node.attributes || {};
				const label = mdastToString(node).trim();

				if (name === 'wikiref') {
					const slug = typeof attrs.slug === 'string' ? attrs.slug : '';
					if (slug) {
						parent.children[index] = {
							type: 'html',
							value: buildWikiRefHtml(slug, label || undefined, wikiMap),
						};
						return;
					}
				}

				if (name === 'abbv') {
					const desc =
						typeof attrs.desc === 'string'
							? attrs.desc
							: typeof attrs.description === 'string'
								? attrs.description
								: '';
					if (desc && label) {
						parent.children[index] = {
							type: 'html',
							value: buildAbbvHtml(label, desc),
						};
						return;
					}
				}

				parent.children[index] = restoreUnknownDirective(node, ':');
			}
		});

		// 2. Handle [[slug]] and [[slug|Label]] wikilinks in text nodes (skip code/inlineCode/link)
		visit(tree, 'text', (node: any, index: number | undefined, parent: any) => {
			if (!parent || index === undefined) return;
			if (parent.type === 'code' || parent.type === 'inlineCode' || parent.type === 'link') {
				return;
			}
			const value: string = node.value;
			if (!value || !value.includes('[[')) return;

			const regex = /\[\[([^\]|]+?)(?:\|([^\]]+?))?\]\]/g;
			const parts: any[] = [];
			let lastIndex = 0;
			let match: RegExpExecArray | null;

			while ((match = regex.exec(value)) !== null) {
				if (match.index > lastIndex) {
					parts.push({ type: 'text', value: value.slice(lastIndex, match.index) });
				}
				const slug = match[1].trim();
				const label = match[2] ? match[2].trim() : undefined;
				parts.push({
					type: 'html',
					value: buildWikiRefHtml(slug, label, wikiMap),
				});
				lastIndex = regex.lastIndex;
			}

			if (parts.length === 0) return;
			if (lastIndex < value.length) {
				parts.push({ type: 'text', value: value.slice(lastIndex) });
			}
			parent.children.splice(index, 1, ...parts);
		});
	};
}
