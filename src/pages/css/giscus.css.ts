import fs from 'node:fs';
import path from 'node:path';
import type { APIRoute } from 'astro';
import { themeDir } from 'virtual:srplife/config';

export const GET: APIRoute = () => {
	const settingsCss = fs.readFileSync(path.join(themeDir, 'src/styles/settings.css'), 'utf8');
	const giscusRaw = fs.readFileSync(
		path.join(themeDir, 'src/styles/components/giscus.css'),
		'utf8',
	);
	const giscusBody = giscusRaw
		.replace(/^@import\s+["']\.\.\/fonts\.css["'];?\s*$/gm, '')
		.replace(/^@import\s+["']\.\.\/settings\.css["'];?\s*$/gm, '');

	return new Response(`${settingsCss}\n${giscusBody}`, {
		headers: { 'Content-Type': 'text/css; charset=utf-8' },
	});
};
