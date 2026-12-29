import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { outDir, siteRoot } from 'virtual:srplife/config';

export interface OptimizedImage {
	src: string;
	width: number;
	height: number;
}

const imageCache = new Map<string, OptimizedImage>();

function resolveLocalPath(src: string | undefined, dirPath: string): string | undefined {
	if (!src) return undefined;
	if (/^(https?:)?\/\//.test(src) || src.startsWith('data:')) return undefined;

	const clean = src.replace(/^\.\//, '').replace(/^\//, '');
	const normalizedRoot = path.resolve(siteRoot) + path.sep;

	const candidates = [
		path.resolve(siteRoot, dirPath, clean),
		path.resolve(siteRoot, clean),
	];

	for (const candidate of candidates) {
		if (!candidate.startsWith(normalizedRoot)) continue;
		if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
			return candidate;
		}
	}

	return undefined;
}

export async function optimizeLocalImage(
	src: string | undefined,
	dirPath: string,
	maxWidth = 1400,
): Promise<OptimizedImage | undefined> {
	const absPath = resolveLocalPath(src, dirPath);
	if (!absPath) return undefined;

	const cacheKey = `${absPath}|${maxWidth}|${import.meta.env.DEV ? 'dev' : 'prod'}`;
	const cached = imageCache.get(cacheKey);
	if (cached) return cached;

	const ext = path.extname(absPath).toLowerCase();
	const relPath = path.relative(siteRoot, absPath).replace(/\\/g, '/');

	if (import.meta.env.DEV) {
		const meta = await sharp(absPath).rotate().metadata();
		const result: OptimizedImage = {
			src: `/_srplife-img/${relPath}`,
			width: meta.width ?? 0,
			height: meta.height ?? 0,
		};
		imageCache.set(cacheKey, result);
		return result;
	}

	const inputBuf = await fs.promises.readFile(absPath);
	const hash = crypto
		.createHash('sha256')
		.update(inputBuf)
		.update(`:${maxWidth}`)
		.digest('hex')
		.slice(0, 8);

	const rawStem = path.basename(absPath, ext).replace(/[^a-zA-Z0-9._-]+/g, '-');
	const astroAssetsDir = path.join(outDir, '_astro');
	await fs.promises.mkdir(astroAssetsDir, { recursive: true });

	if (ext === '.gif') {
		const fileName = `${rawStem}.${hash}.gif`;
		const destPath = path.join(astroAssetsDir, fileName);
		if (!fs.existsSync(destPath)) {
			await fs.promises.writeFile(destPath, inputBuf);
		}
		const meta = await sharp(inputBuf).metadata();
		const result: OptimizedImage = {
			src: `/_astro/${fileName}`,
			width: meta.width ?? 0,
			height: meta.height ?? 0,
		};
		imageCache.set(cacheKey, result);
		return result;
	}

	const fileName = `${rawStem}.${hash}.webp`;
	const destPath = path.join(astroAssetsDir, fileName);

	const info = await sharp(inputBuf)
		.rotate()
		.resize({ width: maxWidth, withoutEnlargement: true })
		.webp({ quality: 75 })
		.toFile(destPath);

	const result: OptimizedImage = {
		src: `/_astro/${fileName}`,
		width: info.width,
		height: info.height,
	};
	imageCache.set(cacheKey, result);
	return result;
}

export async function optimizeContentHtml(html: string, dirPath: string): Promise<string> {
	const imgTagRegex = /<img\b([^>]*?)>/gi;
	const matches = [...html.matchAll(imgTagRegex)];
	if (matches.length === 0) return html;

	const replacements = new Map<string, string>();
	const flexByRebuilt = new Map<string, number>();

	for (const match of matches) {
		const fullTag = match[0];
		const attrs = match[1];
		if (replacements.has(fullTag)) continue;

		const srcMatch = attrs.match(/\bsrc="([^"]+)"/i);
		if (!srcMatch) continue;
		const rawSrc = srcMatch[1];

		try {
			const optimized = await optimizeLocalImage(rawSrc, dirPath, 1400);
			if (!optimized) continue;

			let newAttrs = attrs.replace(/\bsrc="[^"]*"/i, `src="${optimized.src}"`);
			if (optimized.width) {
				if (/\bwidth="[^"]*"/i.test(newAttrs)) {
					newAttrs = newAttrs.replace(/\bwidth="[^"]*"/i, `width="${optimized.width}"`);
				} else {
					newAttrs += ` width="${optimized.width}"`;
				}
			}
			if (optimized.height) {
				if (/\bheight="[^"]*"/i.test(newAttrs)) {
					newAttrs = newAttrs.replace(/\bheight="[^"]*"/i, `height="${optimized.height}"`);
				} else {
					newAttrs += ` height="${optimized.height}"`;
				}
			}
			if (!/\bloading=/i.test(newAttrs)) {
				newAttrs += ' loading="lazy"';
			}
			if (!/\bdecoding=/i.test(newAttrs)) {
				newAttrs += ' decoding="async"';
			}
			if (import.meta.env.DEV && !/\bdata-image-component\b/i.test(newAttrs)) {
				newAttrs += ' data-image-component="true"';
			}

			const isSelfClosing = attrs.trimEnd().endsWith('/');
			const rebuilt = `<img${newAttrs}${isSelfClosing && !newAttrs.trimEnd().endsWith('/') ? ' /' : ''}>`;
			replacements.set(fullTag, rebuilt);

			if (optimized.width && optimized.height) {
				flexByRebuilt.set(rebuilt, optimized.width / optimized.height);
			}
		} catch {
			// Leave original tag untouched if optimization fails
		}
	}

	let output = html;
	for (const [orig, repl] of replacements) {
		output = output.split(orig).join(repl);
	}

	// Pre-populate exact aspect-ratio flex values inside .kg-gallery-image containers to prevent CLS
	output = output.replace(
		/<div class="kg-gallery-image" style="flex: 1 1 0%;">(\s*<img\b[^>]*>)/gi,
		(full, imgPart: string) => {
			const trimmedImg = imgPart.trim();
			const ratio = flexByRebuilt.get(trimmedImg);
			if (ratio) {
				return `<div class="kg-gallery-image" style="flex: ${ratio.toFixed(5)} 1 0%;">${imgPart}`;
			}
			const wMatch = trimmedImg.match(/\bwidth="(\d+)"/i);
			const hMatch = trimmedImg.match(/\bheight="(\d+)"/i);
			if (wMatch && hMatch) {
				const w = Number(wMatch[1]);
				const h = Number(hMatch[1]);
				if (w > 0 && h > 0) {
					return `<div class="kg-gallery-image" style="flex: ${(w / h).toFixed(5)} 1 0%;">${imgPart}`;
				}
			}
			return full;
		},
	);

	return output;
}
