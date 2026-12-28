import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { themeDir } from 'virtual:srplife/config';

const require = createRequire(import.meta.url);
const iconCache = new Map<string, string>();

function resolveIconPath(name: string, pack: 'lucide' | 'simpleicons'): string {
	if (pack === 'simpleicons') {
		try {
			const pkgDir = path.dirname(require.resolve('simple-icons'));
			return path.join(pkgDir, 'icons', `${name}.svg`);
		} catch {
			return path.join(themeDir, 'node_modules/simple-icons/icons', `${name}.svg`);
		}
	}

	try {
		const pkgJsonPath = require.resolve('lucide-static/package.json');
		return path.join(path.dirname(pkgJsonPath), 'icons', `${name}.svg`);
	} catch {
		return path.join(themeDir, 'node_modules/lucide-static/icons', `${name}.svg`);
	}
}

export function getIconSvg(name: string, pack: 'lucide' | 'simpleicons' = 'lucide'): string {
	const key = `${pack}:${name}`;
	const cached = iconCache.get(key);
	if (cached !== undefined) return cached;

	try {
		const svgPath = resolveIconPath(name, pack);
		const svg = fs.readFileSync(svgPath, 'utf8').trim();
		iconCache.set(key, svg);
		return svg;
	} catch {
		console.warn(`[srplife-theme] Icon '${name}' in pack '${pack}' not found.`);
		iconCache.set(key, '');
		return '';
	}
}
